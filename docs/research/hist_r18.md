# Historian r18: how the men stood, what they wore, the floor, and what stood between the lines

Run date 2026-12-14. Branch `hist-r18` (from `main` 1efe796). Asked by D094 ruling 1 and QA
round 11 N4/Q5 items 3 to 5. Reading task on material in the repository only: no downloads and
no web requests. Ledger additions: `docs/sources.md`, section "Added by historian r18".

Blindness and limits:
- I did not read `eval_private/`, `scorer/targets*` or any KPI evidence file. I did not run the
  simulation. No production figure is used below. S001 p.106 prints output figures for the piston
  bench next to the bench sizes; I use only the sizes and the vise and man counts.
- I read `docs/qa/round-11.md` (to see the ranked faults). That disqualifies me as a measurer
  under `docs/research/protocol_em_july1914_photos.md` §0.1, and the July 1914 HathiTrust images
  are not held in the repository anyway. **The July 1914 photographs stayed closed.**
- Plates are the repository page images (S001 halftones, about 970 x 1450 px a page) and the
  NARA print of R001 (S107, 3916 x 2826). Crops and gamma lifts were made in the worktree's
  `build/r18/` (git-ignored) and are not committed. Box means below are the area mean of the
  grey value (0 to 255) of the scan: print values, not reflectances. The tone curve of each
  print is unknown, so only the order of tones inside one plate is evidence.
- Camera angles to the line come from the committed camera solves as reported in
  `docs/research/magneto_layout_evidence.md` §1.1 (R108 yaw 22.7 deg) and
  `docs/research/hist_r11.md` (R001 25.5 deg); I did not re-solve any camera.

Rights: every plate used is PD-ship (S001, 1915; S107, NARA, unrestricted). Reference only for
this note; nothing new is shipped.

---

## 1. How the men stood at the magneto line

### 1.1 State A (1913 low line): R001 and R108

**Sides.** All men on the far side; none on the near (trough and aisle) side in either plate.
This repeats `magneto_A_layout_review.md` Q2; I re-viewed both plates and agree. Confidence
medium-high for the stretches in view.

**Square, turned or staggered: torso turn read per man.** Method: the camera looks along the
line at about 25 deg (R001) and 23 deg (R108) from the near side at the receiving end. For a
far-side man the direction to the lens is therefore about 25 deg off "upstream", towards the
near side. A man standing square to the line is seen about 65 deg off frontal (a three-quarter
view of his front). A man seen in pure profile facing image-right is turned about 25 deg
downstream from square. A man whose torso is seen frontally is turned about 65 deg upstream.
Heads turn more than torsos, so only torsos (buttons, jacket opening, badge, bib) are used.

| Man (R001, M-numbers of the layout review) | Torso seen as | Reading (turn from square; + downstream) | Posture, depth |
|---|---|---|---|
| M1 knitted cap, striped jacket, bib apron | near profile, facing image-right, bib partly seen | about +25 to +45 deg | leaning across at the start; stands about 5 ft before M2 (camera solve, layout evidence §1.1) |
| M2 waistcoat, white sleeves | profile facing image-right | about +25 deg | bent about 30 to 40 deg, close to the rail |
| M3 jacket with badge | three-quarter front (badge, jacket opening, tool in breast pocket) | about 0 to -20 deg | upright, stands behind M2's right shoulder, arms forward past him |
| M4 dark cap | head down, torso hidden | not readable | bent deep (about 60 deg) over the wheel |
| M5 cap, brace | profile facing image-right | about +25 deg | bent about 45 deg, close in |
| M6 moustache | head frontal; torso dark, hidden by M5 | head about -65 deg; torso not readable | upright, stands back: his head rises behind M5's back |
| M7 | bent at the spindle tool | not readable | bent, close in |
| M8, M9 | heads merge | not readable | - |

| Man (R108, S001 p.19) | Torso seen as | Reading | Posture |
|---|---|---|---|
| 1st, moustache, knit cap, buttoned light work jacket | near frontal, button line near the centre | about -40 to -65 deg (towards the lens, upstream) | upright |
| 2nd, flat cap, dark jacket, white collar | profile facing image-right | about +23 deg | bent over the wheel |
| 3rd, cap | behind the 2nd man's shoulder | not readable | stands back |
| 4th | at the vertical spindle tool | not readable | - |

What the two plates show together (confidence low-medium; torso angles plus or minus about
15 deg):
- **Not all square, and not all turned the same way.** The men bent close over the rail are
  in profile, turned about 25 deg downstream (R001 M1, M2, M5; R108 2nd). The men who stand
  upright and back are seen from the front: square to about 65 deg upstream (R001 M3; R108 1st;
  R001 M6 by his head only).
- **Bent-close and upright-back alternate** in the readable pairs: M2 (bent) and M3 (back);
  M5 (bent) and M6 (back); R108 1st (upright) and 2nd (bent). Outlines overlap in the image.
- **Depth stagger:** M3's and M6's heads stand behind the bent neighbour's shoulder or back.
  I cannot measure the depth; "about a forearm" (the crowd file's 15 to 20 cm) is not
  contradicted, and up to about 0.35 m is not excluded. Estimate, low.
- The present model turns every man the same way (-28 deg, downstream, `world/layout/
  crowd_stagger.json` `lineTurn`). The plates agree with that turn for the bent men and show
  the opposite or no turn for the upright men.

**Men per known length (R001).** The only known length in R001 is the flywheel: outside
diameter 14.63 in (S311, D023), wheels nearly touching on the rail. I re-viewed the reading of
`magneto_A_layout_review.md` §2 (hands and tools of 7 men over about 10 wheels, 1.4 wheel
pitches per man, range 1.2 to 1.6) and agree with it qualitatively. **I did not re-measure the
wheel positions.** At the tabled pitch 15.13 in this is 21.2 in (range 18.2 to 24.2 in), which
is the present `magneto.A.station.spacing`. Confidence: relation medium; inches low-medium.
R108 has no measurable known length (wheels too small and blurred); its heads were measured in
`magneto_layout_evidence.md` §1.1 (about 40 in between visible heads, probably every second man
hidden).

**New: the nearest sourced bench pitch in the same department (S001 pp.104, 106, 108, 111).**
- S001 p.111 (leaf 134, page image): "It was in this same assembling department that the first
  moving assembly line, that for assembling the Ford fly-wheel magneto, was installed." The
  department is the piston-and-rod work described on pp.104-108.
- S001 p.106 (leaf 129, page image): in the old style "each bench had 7 piston-holding special
  vises on each side" ("14 men to each bench"), and "The flat-top sheet-metal covered benches
  are 14 feet long and 4 feet wide." The old style is the practice before "the late change"
  (p.110), so 1913, State A.
- Arithmetic (mine): 7 men along one side of a 14 ft bench is **24 in (0.61 m) per man or
  less**, men on **both** sides facing each other across 4 ft. How the old vises were placed is
  not drawn; 24 in is the even-spacing value. Kind: estimate from sourced counts; confidence
  medium for "about 2 ft per man".
- S001 p.104 (leaf 127, page image), dimensioned plan of the new bench (1914): vises 18 in from
  the end, then 5 ft 0 in, 5 ft 0 in, 2 ft 6 in to the inspector's end; three vises on each long
  side, directly opposite each other; inspector's block "G" and inspector "I" at the end. S001
  p.108 (leaf 131, OCR): "3 men on each side of bench and inspector at one end of bench."
- What it means for the magneto line: a second job in the same room in 1913 put men at about
  2 ft along a bench edge, square, both sides. It is an analogue, not a magneto fact. 24 in is
  inside the magneto band (18.2 to 24.2 in) at its top; it does not contradict 21.2 in.

**Heavy-part stations, State A.** The heavy part is the flywheel itself (35 lb, S001 p.277 as
cited in `magneto_A.json`). R001: M1, at the receiving end where bare wheels enter, stands about
5 ft before M2 (camera solve, every variant; layout evidence §1.1): the first man stands apart
from the row. Who puts the bare wheel on the rail is not shown (no man on the near side, nobody
at the end in frame). The unload end of the 1913 line is in no plate. Confidence low-medium for
"the load-end man stands apart"; nothing for the unload end.

### 1.2 State B (1914 chain line): R002, R003, R004

- **R002 (p.109, west end).** One man each side of the pipe stand, both bent over the work and
  seen in profile facing each other across the stand (the camera looks along the axis): square
  to the line, two-sided. A third man (waistcoat) beyond the stand; a fourth dim at the right.
  Stacks of flywheels stand at the left (north-west) of the line start. Confidence medium for
  "square, facing each other".
- **R003 (p.110 upper, middle).** The camera looks almost across the line (about 70 deg,
  `matched_cameras_slice1.md`). Far side: three men face the lens, square, bent over the work;
  two of their heads are about one head-width apart laterally (one bent low in front of the
  other). Near side: two dark-clad men with their backs to the lens, square. So the far-side
  and near-side men face each other across the work. Left of the dark work band: four men in
  long aprons stand **in file**, each in profile facing image-right, i.e. facing along the line,
  about 90 deg off square, hands forward at waist to chest height. What they work at is hidden;
  they could stand beyond a break or the end of the band (as `magneto_layout_evidence.md` §2.1
  says). The plate shows **clusters**, not men with daylight between them. Confidence: square
  two-sided medium-low; the file of four low.
- **R004 (p.110 lower, east end).** Five to seven men in a knot south of the line at the drive
  end, beside the racks of finished flywheels (north). Too dark and blurred to read stance.
- **Pitch, State B: cannot be measured.** No known length is legible on R002 to R004 (flywheel
  edges not resolvable, as earlier passes found; the chain pitch is itself a gap). A face-width
  scale on R003 (about 30 px for about 0.14 m) gives about 0.2 m and 0.4 m between the three
  far-side heads, which only says they overlap; depth is unknown. Not used.
- **Heavy-part stations, State B.** Load end (R002): the first stand's men stand at the stand,
  not apart; the flywheel stacks stand beside the line start. Unload end (R004): a group stands
  off the line beside the racks, partly beyond arm's reach of the line if the camera solve is
  right (`magneto_layout_evidence.md` §2.1, 2 to 7.5 ft south of the axis). Confidence low.

### 1.3 Text on posture (S001 p.111, leaf 134, page image)

"workman should stand upright. A stooping posture very soon tires the workman, and greatly
reduces his efficiency." The 1913 magneto line was built "8 inches lower than it should have
been" (same page). So the stooped, bent-over men of R001 and R108 are what the text says the
low line produced, and the 1914 line at 35 in was raised to stop it. Bent men are correct for
State A; State B men should stand more upright (R002 and R003 still show men bent over the
work; medium-low).

### 1.4 Answers to the brief in short

| Question | State A (1913) | State B (1914) |
|---|---|---|
| One side or both | one (far) side; medium-high | both; medium-low (R002, R003) |
| Square, turned, staggered | bent men about 25 deg downstream; upright men square to about 65 deg upstream; bent-close and upright-back alternate; outlines overlap. Low-medium | square, facing each other across the line; clustered. Medium-low |
| Men per known length | 1.4 flywheel pitches per man (1.2 to 1.6), R001, OD 14.63 in; not re-measured by me. Same-room analogue: 7 men per 14 ft bench side (about 24 in), S001 p.106 | not measurable |
| Heavy-part stations apart | load-end man about 5 ft before the row (R001); unload end not seen | load end at the stand (R002); unload group off the line by the racks (R004); low |
| Where the plates cannot tell | depth of stagger; torso of M4, M6 to M9; who loads the bare wheel | everything about pitch; what the four file men in R003 work at |

---

## 2. Clothing at the flash plates

Counts are of men clear enough to classify a garment; "unknown" is a man seen but not
classifiable. Upper garment is the outermost one seen. "Shirt sleeves" means a shirt as the
outer garment (with braces where visible). R001 is a daylight plate (not flash) and is given
for comparison. Uncertainty per plate: plus or minus 1 in each class unless stated.

| Plate | Date / state | Men classified | Shirt sleeves | Waistcoat over shirt | Dark jacket or coat | Light long coat | Dark top, kind unknown | Apron (clear + possible) | Overalls | Cap | Hat | Bare | Head unknown |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 (S107) | Apr-summer 1913, A, daylight | 13 | 1 (M1, striped) | 1 (M2) | 5 | 0 | 6 | 3 + 0 | 0 | 11 (one knitted) | 1 (dark round crown, low) | 1 | 0 |
| R108 (p.19) | 1913 hardware, A, flash | 4 | 1 (low) | 0 | 3 | 0 | 0 | not decidable (bodies hidden by the line) | 0 | 3 (one knit) | 0 | 0 | 1 |
| R002 (p.109) | spring 1914, B | 4 | 0 | 1 | 1 | 1 | 1 | 1 + 0 | 0 | 2 | 0 | 1 | 1 |
| R003 (p.110 up) | spring 1914, B | 9 | 5 (one striped or dark) | 0 | 3 | 0 | 1 | 3 + 1 | 0 | 2 | 0 | 2 | 5 |
| R004 (p.110 low) | spring 1914, B | (6 seen, low) | 1 | 0 | 0 | 0 | 3 | 1 + 0 | 1 (light, low) | about 3 | 0 | 0 | about 3 |
| R110 (p.105) | spring 1914, piston bench | 6 | 4 | 1 (inspector) | 0 | 0 | 1 | 0 + 1 | 0 | 1 | 1 (soft felt, inspector) | 4 | 0 |
| R111 (p.107 up) | spring 1914, piston bench | 5 | 3 | 0 | 0 | 0 | 2 | 1 + 1 | 0 | 0 | 0 | 3 | 2 |
| R112 (p.107 low) | spring 1914, piston bench | 7 | 3 | 0 | 1 | 1 (inspector) | 2 | 1 + 0 | 0 | 2 (one low) | 0 | 3 | 2 |

**Sums, 1914 flash plates R002, R003, R110, R111, R112 (R004 left out, too dark): 31 men.**
- Upper garment: shirt sleeves 15 (48 %); waistcoat over shirt sleeves 2 (6 %); dark jacket or
  coat 5 (16 %); light long coat 2 (6 %, one is an inspector); dark top of unknown kind 7
  (23 %). The dark tops could be dark shirts, waistcoats or jackets, so the jacket share lies
  between 16 % and 39 %; shirt sleeves (light or striped) between 48 % and 71 %.
- Aprons: 6 clear, 3 more possible (19 to 29 %), long (chest or waist to below the knee) and
  pale where seen, worn over a shirt or a dark top.
- Headwear: bare 13, cap 7, hat 1, unknown 10. Of the 21 heads that can be read, **13 bare
  (62 %)**, 7 caps (33 %), 1 brimmed felt hat (the R110 inspector).
- Braces (suspenders) are visible over the shirt on at least 4 men (R110 1, R111 2, R112 1).
- Magneto plates alone (R002, R003; 13 men): shirt sleeves 5, waistcoat 1, jackets 4, light
  coat 1, unknown 2; caps 4, bare 3, unknown 6.

**1913 plates R001, R108 (17 men):** jackets or coats 8 to 14 of 17; shirt sleeves 2;
waistcoat 1; caps 14 of 16 readable heads, bare 1.

Readings (confidence medium for the direction of the difference, low for each percentage):
- The 1914 flash plates show a shirt-sleeve, largely bare-headed crowd with long pale aprons;
  the 1913 plates show caps and coats. Part of it is department (R110 to R112 are the piston
  bench), part is season: hist_r11 dates R001 and R108 by clothing to a cold month (April/May
  1913 or October 1913 to February 1914).
- Our dark-coated row fits R001 and R108. For State B (April 1914) the flash plates support
  roughly half the men in shirt sleeves (white or light, some striped), a few waistcoats, a
  fifth to a third in dark jackets or dark tops, a fifth to a quarter in long pale aprons, and
  more bare heads than caps.
- For State A in **September** 1913 no plate exists. R001's coats and caps belong to a colder
  month; a September mix may lie between R001 and the 1914 plates. That is an inference, not a
  source (see conflict C2).
- Text: S001 p.438 (leaf 462, page image) warns against "A flowing tie, an open jacket, or torn
  sleeve" among shafts and belts; it implies jackets and ties were worn at work but gives no
  share.

---

## 3. Floors

### 3.1 Text

| # | Fact | Source | Confidence |
|---|---|---|---|
| F1 | "Floors in machine shop are of wood over tar rock or cinders, on a six-inch concrete bottom." Most other factory floors concrete; upper floors of the Woodward building 1-in maple; heat-treatment brick, concrete under machines. Text dated by its own words to February 1914. | S001 p.23, leaf 44 (page image read by r13; OCR re-read now) | high |
| F2 | The magneto line, the piston benches and the transmission work were in one assembling department of the one-storey machine shop. | S001 p.111, leaf 134 (page image); `magneto_location.md` | high (same department); medium (which bay) |
| F3 | Before the 1914 work-slides, parts went "into a box or can" carried, pulled or pushed "by a laborer to the next workman"; slides "cleaned up" the floor. Slides from "the beginning of 1914". | S001 p.272, leaf 295 (page image) | high (text; general to the shops) |
| F4 | Front-axle assembling, 1914: of 44 men a shift "one man is a floor sweeper". | S001 p.185, leaf 208 (r13) | high (one department) |
| F5 | Brake-band chute (August 1914) keeps "the brake bands off the floor while in transit". | S001 p.284, leaf 307 (page image) | high |
| F6 | Aisles "well defined" for visitors; machines fenced; gates and tubular railings. | S001 p.425, leaf 449 (page image) | high |
| F7 | Monorail aisles "kept open, well lighted, and kept clean"; shop "scrupulously clean and sanitary" (promotional tone). | S001 p.426, leaf 450; p.422, leaf 447 (r13) | high on the words |
| F8 | Sawdust and sand boxes in the heat-treat department (plate caption, p.439, leaf 463). | S001 OCR only | medium; not the assembling department |
| F9 | Painted aisle lines, sweeping compound, sawdust on assembly floors: **not found.** Searched the S001 OCR for aisle, gangway, passageway, sawdust, sweep, clean, oil, plank, block, maple, creosote, chips, swarf, turnings. | - | - |

### 3.2 Plates (box means on the scans; repeatable)

**R001 (NARA, State A, daylight).** Crop full-res x 2900-3916, y 1900-2826 viewed lifted.
- Material: **narrow boards running parallel to the line**, butt joints and seams visible; not
  end-grain wood block. Board width against the pipe-leg floor flange: boards look about 0.6 to
  0.7 of the flange's foreshortened depth; with a flange of about 5 in (estimate, not sourced)
  that is roughly 3 to 4 in, strip flooring. Confidence low for the width, medium for "narrow
  boards along the line".
- Tone (box means): floor in the shadow beside the line (3150,2150-3350,2350) **18**; aisle 1 to
  2 m off the line (3550,2250-3850,2550) **26**; aisle further along (3500,1950-3850,2100) 21;
  nearest floor at the bottom (3300,2650-3800,2800) 41. References in the same plate: dark
  jackets M3 30 (2500,850-2650,1050), M6 27 (3050,750-3150,850); white sleeve M2 230
  (2230,900-2330,1080); top of flywheel F1 228 (1150,1950-1600,2020). **The floor beside the
  line prints darker than the men's dark wool jackets; the aisle about equal to them.**
- Pattern: a dark band along and under the line and trough (oil drip plus the line's shadow:
  the two cannot be separated); a lighter, greyer, less contrasty zone 1 to 2 m into the aisle
  (worn by feet; low-medium); a light streak along the seam at the leg foot; small dark round
  objects (washers or nuts) and one bright short rod lying on the boards. No sawdust, no
  painted line, no stock on this patch of aisle.

**R108 (S001 p.19, State A hardware, flash).** Boxes on the page image (970 x 1452).
- Aisle floor (700,1080-820,1180) **66**, (560,1130-680,1200) 69, at the trough foot
  (500,1190-600,1220) 67. References: first man's mid-tone jacket 75 (260,940-330,1000); second
  man's dark jacket 53 (380,890-430,950); first man's face 96 (318,870-350,905); white cloth on
  the trough 126 (618,995-645,1065); trough contents 59 (400,1090-500,1150); paper margin 199.
  **The flash-lit aisle prints between a dark and a mid-tone jacket, about half the white
  cloth.** Board seams faintly visible, parallel to the line.

**R002 (S001 p.109, 1914, flash).** Floor (470,760-540,820) **31**, (610,760-660,800) 33; white
coat 97 (537,488-573,587); apron 68 (676,564-702,670); sheet-metal box on the floor 87
(583,799-623,829). Floor dark and mottled, about a third of the white coat.

**Other plates (viewed, not measured):** R004 (p.110 lower) mid-dark floor with two white paper
scraps; R028 (p.111, transmission casings, same department) floor mid-grey under flash, even,
with three or four small light objects (boxes or blocks, 6 to 8 in by eye) on it; p.120 lower
(motor line) small debris under the bench; p.122 lower boxes stood on the floor; p.124 bars and
parts lying on the floor by two barrels; p.420 upper (machine shop) dark floor with stacked
blanks on it; p.420 lower and S147 p.11 (1915) a light-grey wood-block aisle (r13).

### 3.3 Floor reflectance

- Nothing new in the ledger. S329 Bell 1912, p.49: plain deal clean 0.45, plain deal dirty
  0.20; black paper 0.05; black cloth 0.012. No figure for oiled shop floors. S330 Clewell
  1913: no numbers. S331 Taylor 1920: none for building materials.
- Estimate (unchanged from hist_r13, now with a same-plate reference): magneto-bay boards
  **0.05 to 0.20**. Reasoning: in R001 the aisle prints like the dark wool jackets and the strip
  beside the line darker still; dark wool cloth is far below Bell's dirty deal (0.20). So the
  aisle is near the bottom of the range (about 0.05 to 0.10) and the strip beside the line
  below it. Confidence low-medium. The model's `wood_plank` Y 0.054 (r13 table) sits inside;
  QA round 11's fault is the pattern (no oil band, no wear path, no litter), not the mean.

### 3.4 What this gives the floor material (description only; estimates)

- Boards about 3 to 4 in wide (low), laid parallel to the line (medium).
- Darkest along and under the line and trough, about 0.3 to 0.5 m each side of the line's
  footprint (by eye on R001; low): oil, drips and shadow.
- Aisle 1 to 2 m off the line lighter and greyer, scuffed, seams filled (low-medium).
- Small litter: washers, nuts, a pin or two, paper scraps (R001, R004, R028); no sawdust seen.
- 1914 plates of the same department print the floor mid-grey to dark under flash; nothing
  shows it pale and clean except 1915 views of other departments (wood block, r13 conflict K2).

---

## 4. Emptiness and order: what stands between and beside the lines

Plates examined (17 views): R001, R108, R002, R003, R004, R110, R111, R112, R028 (p.111), p.113
upper and lower, p.118, p.120 upper and lower, p.122 upper and lower, p.124, R006 (p.285 both),
R109 (p.284), p.420 upper and lower. Ordered by the number of views in which the item appears.

| # | Item | Views (of 17) | Where | Note |
|---|---|---|---|---|
| 1 | Overhead clutter: shafting, pulleys, belts, pipes, girders, cords | 14 | R001 (dense shafting and pulleys), R004 (pipes, lamps), R003, R108, R110-R112 (disc reflector, pulleys), p.118, p.120, p.122, p.420, p.425 | the model's "regular empty roof" (QA Q5 item 5) is the opposite of every view |
| 2 | Electric drop cords and pendant lamps hanging into the work zone | 9 | R001 (vertical cords to the line), R002, R003, R004 (cable across), R112, p.120 upper (hose or cable), p.122 | |
| 3 | Parts stacked in piles or on racks beside the line | 9 | R002 (flywheel stacks at the start), R004 (racks of flywheels, stacked high), R028 (pyramids on the bench, stacks behind), R110 (pistons in cans), p.113 lower (cylinders on shelves), p.120 upper (rack of parts), p.122, p.420 upper (blanks stacked on the floor), R006 lower (racks) | |
| 4 | Sheet-metal troughs, tote boxes, trays, small boxes | 9 | R001, R108 (troughs), R002 (box on the floor), R111 (box on the bench), R028 (small boxes on the floor), p.118 (labelled box on a side table), p.122 lower (boxes on the floor and on the line's shelf), p.124 (crate), R109 (crates) | S001 p.272: "box or can" carried by laborers before 1914 slides |
| 5 | Hung cloths and sheets: tarpaulins, rags, garments | 7 | R001 (canvas at left), R003 (sheets above the far side), R004 (light panel or sheet), R108 (white cloth on the trough end; white bundle at the right edge), p.120 upper and lower (rags hanging from the bench edge) | |
| 6 | Second benches and side tables close beside the line | 7 | R001 (second pipe line with men), R028, R110-R112 (parallel benches), p.118, p.122 upper (separate iron-top bench) | |
| 7 | Barrels, drums, tanks | 5 | R028 (tall drum), p.113 lower (tank), p.124 (two barrels), R109 (barrels), R002 (large drum at the right edge, identity open) | S001 p.284: press work formerly "in barrels, by truck men" |
| 8 | Litter on the floor (small parts, scraps, chips) | 5 | R001, R004, R028, p.113 upper (babbitt chips), p.120 lower | |
| 9 | Men not at the line: walking, standing back, inspectors | 5 | R004 (blurred walking figure), R110, R112 (inspectors), R003 (file of four), R001 (men at the back bench) | |
| 10 | Hand trucks and wheeled stands | 2 (low) | R028 (pipe frame with wheel, right), p.124 caption ("small wooden stand on rollers"); R108 an upright bar at the left edge, perhaps a truck handle | text: "hand truck delivery" (p.284), "truck men" (p.284) |
| 11 | Painted marks and numbers on steel | 2 | R001 ("X" on a girder), p.425 ("16" on a column) | |
| 12 | Danger signs | 0 legible in these views | - | S001 p.438: "Danger signs ... are everywhere in evidence" |
| 13 | Fire buckets | 0 | - | not found in plates or the S001 OCR (bucket, pail); sawdust and sand boxes only in heat-treat (F8) |
| 14 | Clothing hung on columns | 0 clear | R108's white cloth hangs on the trough end, not a column | |
| 15 | A pail or spittoon | 1 (low) | R108: dark round vessel with a light rim under the white cloth | |

Readings:
- The two strongest differences from the model are overhead density (item 1, 14 of 17) and
  stock beside the line (items 3 and 4, 9 of 17 each). Hung cloths (item 5) are already in the
  model for R001 (D020 hangings).
- State A text supports more stock on the floor than State B: boxes and cans moved by laborers
  until the 1914 slides (S001 p.272, F3), barrels and trays for press work until December 1913
  (p.284).
- Signs: S001 says they were everywhere, but none is legible in the views read. Their form is
  unknown; any sign in the model is an estimate.

---

## 5. Proposals (not made; for the chief architect)

1. **`magneto.A.station.spacing`: no value change.** The plates give no reason to widen it; R001
   gives 1.4 pitches per man and the new same-room analogue (S001 p.106, 7 men along a 14 ft
   bench side, about 24 in) is inside the band. Proposed note addition: "Analogue in the same
   assembling department (S001 p.111): old-style piston bench 14 ft long, 7 vises a side, 14
   men (S001 p.106, leaf 129), about 24 in per man, square, both sides; new style 1914, three a
   side at 5 ft centres, opposite (p.104 plan, leaf 127)." Kind estimate, confidence low-medium.
2. **Stance (world layout, not a sim parameter):** `world/layout/crowd_stagger.json` `lineTurn`
   turns every State A man -28 deg (downstream). Proposal: alternate by posture: bent-close men
   about 25 deg downstream; upright-back men 0 to 45 deg upstream; depth stagger 0.15 to 0.35 m
   between them. Source S107 (R001 M1, M2, M3, M5, M6) and S001 p.19 (R108 men 1 and 2);
   estimate, confidence low-medium. If hand contacts do not allow it, keep -28 deg and record
   the departure. Not a pitch change, so no input is tuned to a picture.
3. **`magneto.A.workers.side_of_line`:** unchanged (one side). **`magneto.B.workers.side_of_line`**
   unchanged (both sides); add R003's square facing of near- and far-side men as support
   (medium-low).
4. **Costume mix, State B:** about half the men in shirt sleeves (light or striped), a few
   waistcoats, 16 to 39 % in dark jackets or tops, 19 to 29 % in long pale aprons, about 60 % of
   readable heads bare, 33 % caps. Source: S001 pp.105, 107, 109, 110 plates (counts in §2);
   estimate, confidence low-medium. State A: R001's mix (coats and caps) is a cold-month mix
   (conflict C2).
5. **Floor:** keep the reflectance range 0.05 to 0.20; add a pattern: dark band along and under
   the line, lighter worn aisle 1 to 2 m off it, narrow boards along the line, small litter.
   Sources S001 p.23, S107 (R001), S001 p.19 (R108); estimate, low-medium.

## 6. Conflicts for the chief architect

- **C1 Floor tone, R001 against R108 (same 1913 line).** R001 (daylight) prints the aisle as
  dark as the dark jackets; R108 (flash) prints it between a dark and a mid-tone jacket, about
  half the white cloth. Readings: (a) daylight from the roof glazing reaches the floor less than
  the men (shadowed by line and men), and the flash lights the floor from the side, so both fit
  one dark floor; (b) different stretches of floor, R108's less oiled. The plates cannot decide.
- **C2 State A costume by season.** R001 and R108 (clothing: a cold month, hist_r11) against a
  scene dated September 1913, for which no plate exists; the 1914 spring flash plates show
  shirt sleeves and bare heads. Which mix is right for September is open.
- **C3 Stance, model against plates.** Model: every State A man turned -28 deg downstream.
  Plates: two turn directions, by posture (§1.1). Low-medium.
- **C4 R003's file of four.** Profile, facing along the line, aprons unbroken: either they work
  facing along the line (no other plate shows it) or they stand beyond a break or end of the
  work band. Open since `magneto_layout_evidence.md` §2.1; not resolved here.
- **C5 Cleanliness: text against plates.** S001 pp.422, 426 ("scrupulously clean", aisles
  "kept clean") against R001's oil-dark boards with small litter and R002's mottled dark floor.
  The text is promotional and 1914-15; both can be true (swept, but oil-soaked wood).

## 7. Not done or not verifiable

- July 1914 magneto photographs: not opened (protocol disqualification; not held).
- R001 wheel positions not re-measured; spacing reading taken from the layout review.
- Torso angles are by eye against the camera yaw; no pose was solved.
- Board width rests on an unsourced flange size.
- S001 p.108 ("3 men on each side") read on the OCR only; consistent with the p.104 plan read on
  the page image. S001 p.439 caption (sawdust and sand boxes) OCR only.
- No anthropometric source checked for shoulder widths (none in the ledger).
- S147 (Factory Facts) photographs not re-read for clothing or clutter.
