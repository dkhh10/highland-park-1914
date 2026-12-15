# Matched cameras and photo index, slice 2 (John R final assembly room, State A chassis area)

Historian, 2026-12-14, branch `hist-slice2-cameras`. Desk work on files already in the repo; no
downloads, no web requests. Inputs frozen at 103acb1 are not touched; nothing under `sim/`,
`world/` or `scorer/` was edited. Findings that would change an input or the built room are
listed as conflicts for a later model version (section 6).

Holdout care: several pages read for this note print chassis output or timing figures (S001
p.135-136, p.142, p.150-151; S106 p.675; the captions of R025 and R057; S142's title). None is
copied here. Where a caption carries such a figure it is shortened and marked "[rest omitted]".

## 1. Method

Plant frame HP-1914 (feet; X east, Y north, Z up), as in `world/layout/plant.json` and
`chassis_B.json`. s = Y - 227 is feet north of the south end of the State B rails. Yaw is degrees
from +X towards +Y (90 = north; heading theta degrees west of north is yaw 90 + theta).

1. Plates were read at the best local resolution: S106 v.47 pp.674-675 (300 dpi, about twice the
   linear resolution of the S001 scan) for R007 and R008; native S001 page images (970 x 1452,
   `pdfimages` from `docs/reference/S001/raw/`) for the rest; the LoC master for R017.
2. Vanishing points and the horizon came from Hough segments (`world/cameras/tools/plate_edges.mjs`)
   checked by hand on gridded crops (`plate_grid.mjs`). All interior plates that could be measured
   behave like a level view camera with a shifted lens (verticals near parallel; horizon 31-36 %
   from the top on the EM/S001 halftones, near the centre on R017).
3. Cameras were solved with `world/cameras/tools/solve_camera.mjs` (Levenberg-Marquardt over
   position, yaw, pitch, roll, focal length, principal point) from point, line, vanishing-point
   and height observations, with competing identifications of the same plate features run as
   variants. Where the solver did not converge (R017), the camera was solved analytically from
   wheels of known spacing and the column rows.
4. Known dimensions used: column grid 20 ft along the lines, rows at X 792.917 and 767.917,
   east wall X 818 (S106 p.672, slice2_inputs); rail gauge about 3 ft; Model T wheelbase 100 in;
   wheel diameter 30 in (`estimate`: Model T 30 x 3 / 30 x 3.5 tyres, not measured in a plate).
5. Status words: **solved** = unique identification and a fit residual under about 5 px on the
   plate; **roughly placed** = position known to a few feet to tens of feet and direction to
   about 10-20 degrees, or two competing solutions; **not usable** = no structure that fixes a
   pose, or not this room or not this date. Scratch fits and overlays were kept outside the repo
   (session scratchpad), so the numbers below are the record.

## 2. Photo index (John R room, State B; State A chassis area)

Direction column: how the compass direction is known. "Caption" = the printed caption states it.
Dates as the source gives them, then our reading. State: A = Sept 1913, B = Apr 1914, "B-" =
between Jan and June 1914 (the line was rebuilt in steps), "post-B" = later.

| Id | Source, page / leaf | Source date; our date (conf.) | State | What it shows | Camera looks | How we know |
|----|---------------------|-------------------------------|-------|---------------|--------------|-------------|
| R007 | S001 p.137, leaf 160; same halftone S106 v.47 p.674 | book 1915, serial Aug 1914; text: first high line Feb 1914 (0.8) | B- (Feb 1914) | First elevated-rail line under construction; idler at the south end; tank platform across the lines, tanks two tiers on end, two pipe guard rails; old floor-level lines with chassis on wheels at left | NNW, 10-22 deg west of north | Caption (idler at the south end, camera beyond it); line vanishing point right of centre with the middle column row on the left |
| R008 | S001 p.138, leaf 161; S106 v.47 p.675 | as R007 (0.8) | B- | "View point north of the tank-platform"; chain not yet stretched; mufflers on the floor at left; pendant lamps | NNW, about 24 deg west of north | Caption gives the station; columns west of the near line; solver |
| R009 | S001 p.141 upper, leaf 164 | 1915; spring 1914 (0.6) | B | Frames mounted on springs; stacks of springs and frames; window wall with high multi-pane sash in the background; flared-capital columns | SE | Caption: "View looking southeast, toward the gasoline-tank platform" |
| R010 | S001 p.141 lower, leaf 164 | 1915; spring 1914 (0.6) | B | Press fixing fender and run-board brackets at the north end of the frame-and-springs line; negative number 905 at lower right | not known | Caption gives the station only |
| P165 | S001 p.142, leaf 165 (not in photo_index.md) | 1915; spring 1914 (0.6) | B | Placing axles under frames and springs at the start of the lines; tanks on the tank platform in the background; square column | roughly north | Station is the line start; the tank platform is ahead of the camera. The page prints holdout figures (skipped) |
| R011 | S001 p.143, leaf 166 | 1915; spring 1914 (0.6) | B | Lines north of the tank platform, elevated view; square column with flare between lines; at far left a light wall over a dark dado with a multi-pane sash window | NW | Caption: "Looking to Northwest" |
| P167 | S001 p.144, leaf 167 (not in photo_index.md) | 1915; spring 1914 (0.6) | B | Lowering the motor onto a chassis from the overhead chain-hoist rails; close view, two men | SW | Caption: "Looking to southwest; shows overhead chain-hoist rails" |
| P168 | S001 p.145, leaf 168 (not in photo_index.md) | 1915; spring 1914 (0.6) | B | "After Taking the Dash Assembly", high view down a line; row of flared-capital columns; bright windows at upper left; a wheel at lower right beside the line | S | Caption: "Looking southward from radiator platform" |
| R012 | S001 p.146 upper, leaf 169 | 1915; spring 1914 (0.6) | B | Applying the radiator; inclined radiator slide with treads from the platform; flared capitals; pendant lamp; window wall at upper left | S | Caption: "Looking southward, showing radiator platform" |
| R013 | S001 p.146 lower, leaf 169 | 1915; spring 1914 (0.6) | B | Applying wheels; tiered racks of tyred wheels at left; two columns with flared capitals; pendant lamps | N | Caption: "Looking northward from radiator platform" |
| R014 | S001 p.147, leaf 170 | 1915; spring 1914 (0.6) | B | Man in the pit under a chassis (last operation) | along the line, close | photo_index.md (not re-read this pass) |
| R015 | S001 p.148 upper, leaf 171 | 1915; Feb-June 1914 (0.7) | B- | Same negative as R017 (cropped) | NW | See R017 |
| R016 | S001 p.148 lower, leaf 171 | 1915; spring 1914 (0.6) | B | Filling the radiator and starting the motor at the starter; friction drive in the floor; bright window wall behind; a column with "15" painted near its top | E (about 0 +-20 deg yaw) | Car nose points left; travel is south to north (S106 p.672 caption), so north is left and the camera faces east; the window wall behind is then the John R (east) wall |
| R017 | LoC print 755 (S303); = S001 p.148 upper | LoC undated; Feb-June 1914 (0.7) | B- | Chassis leaving the rails onto the roller-slat deck; four more chassis on their own wheels beyond; chain-drive casings at left; flared-capital columns; a dome reflector | NW, about 45 deg west of north | Re-derived from the plate, see 4.3 (agrees with D107 ruling 4 "looks north") |
| R018 | LoC print 197 (S303) | LoC undated; late 1913 - early 1914 (0.4) | B- or earlier | Chassis coming off the line on their own wheels | not re-examined | photo_index.md only |
| R019 | S001 p.149, leaf 172 | 1915; spring 1914 (0.6) | B (outdoor) | Rear wheels on idlers, John R Street track | along the track | photo_index.md |
| R020 | S001 p.150, leaf 173 | 1915; spring 1914 (0.6) | B (outdoor) | John R Street track filled with cars | probably S (low) | photo_index.md |
| R021 | S001 p.151 upper, leaf 174 | 1915; spring 1914 (0.6) | B (outdoor) | Body chute on the John R facade | NW | Caption: "Looking Northwest" |
| R022 | S001 p.151 lower, leaf 174 | 1915; spring 1914 (0.6) | B (outdoor) | Placing the body on the chassis | not known | close view |
| R023 | NARA print 917 (S304); same negative as R022 | Commons "1913"; spring 1914 (0.7) | B (outdoor) | Body drop at the chute, street side | not re-examined | photo_index.md |
| R024 | S001 p.156, leaf 179 | 1915; spring 1914 (0.6) | B (outdoor) | Endless chain lowering tanks from the top floor, outside, to the tank platform inside | NW | Caption: "John R street side of the shop, looking northwest" |
| R025 | S001 p.131, leaf 154 | 1915; text dated 1 June 1914 (0.6) | B | "From the Test Block the Motors Are Taken to within Reach of the Chassis-Assembling Line in Truck Loads of 5 Motors Each ..." [rest omitted] | along the truck row | photo_index.md |
| R026, R027 | S001 pp.153-154, leaves 176-177 | 1915; spring 1914 | B | Body-and-top line, not the John R ground floor room | - | out of this room |
| R057 | S143 (American Machinist v.39 p.442, 11 Sep 1913), Fig. 11 [caption omitted: carries a rate] | printed 11 Sep 1913; photo summer 1913 (0.8) | A | Stationary assembly: frames on tall horses, rear axles on high stands, tanks on the floor; long room of 15+ bays; square columns with flared capitals and a dark lower band; on the right a wall of tall multi-pane sash over a dark dado; open floor (aisle) on the right | along the room; compass not known | Text says only "taken in the assembling department" (S143 p.442) |
| R085-R087 | S147 pp.23-25 | 1915 brochure; c.1915-16 (0.6) | post-B | Final assembly and mechanical starter, later layout | - | index only |

Count: **28 plates indexed** (R007-R027, R057, R085-R087, and three S001 plates without an R id:
P165, P167, P168). The three P ids are provisional labels for this note; `photo_index.md` was not
edited.

## 3. Camera table

| Id | Status | X | Y (s) | Z (lens) | yaw | pitch | HFOV | Fit | Conf. |
|----|--------|---|-------|----------|-----|-------|------|-----|-------|
| R007 hyp. A | roughly placed | 804.4 | 220.1 (-6.9) | 6.3 | 112.4 | 0 (lens shift) | 48 | 9.6 px rms | low |
| R007 hyp. C | roughly placed | 804.5 | 209.4 (-17.6) | 6.0 | 100.2 | 0 (lens shift) | 22 | 7.0 px rms | low |
| R008 H1 | roughly placed | 817.1 | 302.4 or 282.4 (75 or 55) | 6.0 | 114.5 | 0 (lens shift) | 50 | not stable (leg-height check fails) | low |
| R017 | roughly placed (best of the set) | 809 +-1.5 | 549 +-5 (322) | 4.6 +-0.4 | 135 +-5 | 0 (level) | 62-66 | analytic, no rms | low-medium |
| R016 | roughly placed (direction and station) | west of the photographed line | 554-587 (327-360, starter section) | about 5 | 0 +-20 | about 0 | not measured | - | low |
| R011 | roughly placed (direction) | near line 1-2 | north of s 55 | 10-12 (elevated) | 110-135 | down | not measured | - | low |
| R012 | roughly placed (station) | on the radiator platform | about 500-506 (273-279) | about 12-13 `estimate` (deck 7.5 ft + standing eye) | 270 | down | not measured | - | low |
| R013 | roughly placed (station) | on the radiator platform | about 500-506 | about 12-13 `estimate` | 90 | down | not measured | - | low |
| P168 | roughly placed (station) | on the radiator platform | about 500-506 | about 12-13 `estimate` | 270 | down | not measured | - | low |
| R009 | roughly placed (direction) | NW of the tank platform | north of s 55 | about 5 | about 315 | about 0 | not measured | - | low |
| P165 | roughly placed (direction) | at the line start | south of s 50 | elevated | about 90 | down | not measured | - | low |
| R057 | not usable in the plant frame | room not located (section 7) | | about 4-5 | along the room | about 0 | | | - |
| R010, R014, P167, R022 | not usable | close views, no measurable structure | | | | | | | |
| R085-R087 | not usable | post-B layout | | | | | | | |
| R018, R019, R020, R021, R023, R024, R025 | not attempted this pass | | | | | | | | |

Honest count: **0 solved, 11 roughly placed, 7 not usable, 7 not attempted** (R015 is a crop of
R017, R026/R027 are another room). No camera reaches the "solved" bar: R007 and R008 each have
two self-consistent solutions, and R017 rests on an assumed wheel size.

Note on the existing first-guess files in `world/cameras/slice2/`: `R017.json` (heading 200 deg,
i.e. looking south-south-west, Z 3.5) contradicts D107 ruling 4 and this re-derivation; `R016.json`
(facing east) agrees; `R007.json` (X 801, Y 222, Z 5.1) lies between hypotheses A and C;
`R008.json` (X 797, Y 287) assumes line 2. Not edited (out of scope).

## 4. Per-camera notes

### 4.1 R007 (S106 p.674, crop [227, 284, 1498, 1801] of the 300-dpi page)
- Line vanishing point about (1448, 636), horizon v 636-640 (35 % from the top). Verticals
  near parallel: level camera, shifted lens (or a crop of a larger negative).
- The near column stands west of the line: it is the middle row, so the photographed line is
  line 2, the middle line. This agrees with the dossier: the first high line was the middle one.
- The rails fit a gauge of about 3 ft. The chain appears about 0.7 ft east of the axis; either
  the chain is off-centre or one rail identification is wrong.
- Two solutions survive, differing in which column line the near column stands on:
  - **A** (near column at Y 243.3): wider lens (HFOV 48 deg, the same lens as R008 H1). The tank
    platform then falls at s about 24-28, and each tank tier would be about 3.7 ft tall.
  - **C** (near column at Y 263.3): longer lens (HFOV 22 deg). The tank platform then falls at
    its p.672 position (s 50.7-54.9), and each tank tier is about 1.9-2.0 ft. That fits a Model T
    tank on end better (`estimate`; the tank dimension is not sourced).
  - Parsimony (one lens for R007 and R008) favours A; the platform position and tank size
    favour C. Undecided.
- Measured in both solutions:
  - tank platform deck top about 8.4-8.7 ft;
  - two horizontal pipe guard rails along the deck edge in front of the tanks.
- Clear height from the column base (v about 1070) and the horizon: the column is still plain
  shaft at the top edge of the frame, so the soffit there is at least 2.47 x lens height, about
  13.6-15.5 ft. This is a lower bound for that column, not a measurement of the ceiling.
- Apparent column width 25-31 in. No dark band is visible on the column.
- Left of the column, chassis on their own wheels stand on floor-level lines: in February 1914
  the old low lines were still working beside the first high line.

### 4.2 R008 (S106 p.675, crop [232, 338, 1492, 1800])
- Vanishing point about (1422, 588); horizon 32-33 % from the top.
- Four columns at u 580, 818, 970, 1057 are projectively regular (one row at 20-ft pitch).
- **H1**: the near line is line 1 and the camera stands about 1 ft inside the east wall. The
  column width then works out to about 18 in, and the far-left column at u about 355 projects
  onto the west row.
- **H2** (the near line is line 2) needs 8-in columns and a 24-deg lens. It is rejected.
- Under H1 the plate shows line 1 under construction and the bars further left are line 2. This
  contradicts the index and dossier reading "line 2, west side" (conflict C7).
- H1 puts the capital flare bottom at about 11.8 ft and the soffit at about 14 ft.
- Not explained:
  - a dark vertical strip at the right edge;
  - a leg-height check that fails (my reading of which leg is which is probably wrong).

### 4.3 R017 (LoC 755; D107 ruling 4 re-derived)
Evidence in the plate for the viewing direction:
1. The roller-slat deck begins near the camera and runs away from it. It has close transverse
   slats or rollers, side members with rows of small rollers, and a tail drum at the near end
   (u about 580).
2. Chassis 1 straddles the end of the rails. Its rear axle is still over the rail at lower
   left, while its front wheels are already on the deck. Chassis 2-5 stand further away on their
   own wheels.

Reading:
- Cars leave the rails onto the roller frames. S106 p.672 caption: the chassis "take the wheels,
  run on the wheels on roller frames over the motor-starting drive". The roller frames therefore
  lie north of the rails, and the flow runs away from the camera.
- The chain-drive casings stand at the near left (S001 p.148 caption: "The sheet-steel casings
  enclosing the chain-driving belt are shown at upper left"). The drive is at the north end of
  the rails; the idler is at the south end (S001 p.137 caption).
- The tanks sit on the camera side of each dash, which puts the driver's seat behind the dash
  (S001 p.148: "The driver is sitting on the gasoline tank"). So the noses point away from the
  camera.
- Conclusion: **the camera looks downstream, north-west.** This agrees with D107 ruling 4 ("looks
  north").

Analytic solve:
- Horizon v 585. The line vanishing point is at u about 1957, outside the frame. Level camera.
- From the 100-in wheelbase and 30-in wheels (`estimate`): f about 1150-1250 px (HFOV 62-66 deg),
  and the camera axis about 45 deg west of the line.
- The near hub line is about 8 ft west of the camera, so the line axis is about 10.6 ft west. The
  column row is about 16.2 ft west of the camera.
- Identification: line 2 with the middle row. The plan puts the row 7.4 ft from the axis; the
  plate gives 5.5 ft (conflict C6, low).
- Camera X 809 +-1.5, Y about 549 (s about 322), lens 4.6 ft. Deck top about 1.0 ft.
- The camera stands between line 2 and line 1's starter deck (deck edge X 810.7), so it is
  physically possible.

### 4.4 R016, R011, R012, R013, P168, R009, P165
Direction comes from the caption (or from the car's orientation, for R016). The station comes
from the caption ("from radiator platform", "north of tank platform", the starter). None was put
through the solver. The halftones are 970 px wide and the vanishing structure is short, so each
would need a dedicated solve at higher resolution (download item 1).

R016: the column with "15" painted near its top is the only column number seen in any plate.
The numbering scheme is not known.

## 5. G3: openings and walking routes (April 1914)

| # | Opening or route | Position | Source | Conf. |
|---|------------------|----------|--------|-------|
| 1 | **Door D**, east wall, north end: the chassis is driven out through it onto the John R Street track; the driver "walks back into the shop and takes out the next chassis" | p.672 shows a gap in the east-wall line at about Y 608-625 (my scaling, 5.3 px/ft from the rails' south end). Model: Y 606.3-620.3. They agree within about 2-5 ft | S106 v.47 p.672 (plan, caption "through the door, D"); S001 p.150, leaf 173 (paraphrased) | high (exists); medium (position +-5 ft) |
| 2 | **Second east-wall opening, unlabelled**: a gap in the wall line with the same jamb symbols as D | Y about 411-428 (s about 184-201), just north of the body-chute box and the dash platform's east end | S106 v.47 p.672, read at 3x on the 300-dpi copy | medium (that something is drawn); low (that it is a door, and its use) |
| 3 | Tank conveyor through the east wall: tanks come down an endless chain outside the building and go in to the tank platform | Y about 281-287 | S106 p.672 ("Tank Conveyor"); S001 p.156, leaf 179 caption (R024) | high |
| 4 | Engine conveyors (overhead chain-hoist tracks) from the west, past the west column row | about s 120-134 (plan; Y about 347-361). Corrected 2026-12-15, re-measured on the 1352 x 1987 render: ~~about s 170-200~~, which is the dash platform's neighbourhood (s about 174-178) | S106 p.672 | high (exists); not walkable |
| 5 | Radiator conveyor from the west to the radiator platform | about s 273-279 | S106 p.672 | high; not walkable |
| 6 | Motors trucked "to within reach of the chassis-assembling line in truck loads of 5 motors" (caption, R025, dated 1 June 1914) | route not drawn | S001 p.131, leaf 154 | high that trucks ran in the room; route unknown |
| 7 | Body chute: outside, on the John R facade, from the second floor down to the street | Y about 367-410 (architecture.md) | S001 p.139 and p.151; S106 p.672 | high; not an opening into the room |
| 8 | West wall (party wall to the one-storey machine shop) | R011 shows, at far left, a light wall over a dark dado with a multi-pane sash window. The camera looks NW, so that wall is the west wall or the south wall | S001 p.143, leaf 166 | low (which wall); open conflict D107 ruling 3 |

Rows 1-3 and 7 also concern the yard: the John R side is a public street with the track, not a
yard.

Not known (searched S001 OCR for door, doorway, aisle, gangway, passageway, runway, tunnel,
elevator, freight, archway and opening; S106 pp.672-675; S142 pp.757-762; S143 p.442):
- any aisle in the room (p.672 draws none; the strips west of line 3 and in the 25-ft bay west
  of the west row are the only free floor);
- any opening in the west wall;
- the south end of the room and how it joins the rest of the ground floor;
- stairs or elevators in the room.

S001 p.151 (leaf 174) says assembly operations were formerly done "between the shop door whence
the cars come out and the body chute". This is consistent with a door south of D, such as
opening 2, but it does not prove one.

## 6. Conflicts (plate or plan against the built room or the index)

The built-room values come from `plant.json`, `chassis_B.json` and the dossier. Both readings
are given for each conflict; nothing is resolved here.

| # | Item | Plate / plan reading | Built or indexed value | Conf. of the plate reading |
|---|------|----------------------|------------------------|----------------------------|
| C1 | Clear height | R007: at least 13.6-15.5 ft (near column, lower bound). R008 H1: flare bottom about 11.8 ft, soffit about 14 ft | 12 ft clear (range 11-14, D103); flare bottom 9.25 ft | low-medium |
| C2 | Tank platform deck top | R007: about 8.4-8.7 ft | 7.0 ft top, 6.5 ft underside | low-medium |
| C3 | Tank platform guard rails | R007: two horizontal pipe rails along the deck edge | none | medium-high (plainly visible) |
| C4 | Tank platform position, Feb 1914 | R007 hyp. A: s about 24-28; hyp. C: s about 50-55 | s 50.7-54.9 (p.672, about June 1914) | open. Feb and June could both be right |
| C5 | Column shaft width | R007: 25-31 in; R008 H1: about 18 in | 20 in (16-24) | low (the two plates disagree) |
| C6 | Middle row offset from the line 2 axis | R017: about 5.5 ft | 7.4 ft (800.33 - 792.917, plan) | low |
| C7 | Line shown in R008 | H1: line 1 | index and dossier: line 2 | low |
| C8 | R017 direction and lens height | NW, 45 deg west of north, lens 4.6 ft | D107: north (agrees). photo_index.md: about 25 deg off the axis, "probably looking south". `R017.json`: heading 200 deg, Z 3.5 | medium |
| C9 | West-wall window | R011: sash window over a dado, at far left | west wall modelled solid (D107 ruling 3, open) | low |
| C10 | Second east-wall opening | p.672: gap at Y about 411-428 | not modelled (door D only) | medium-low |
| C11 | Dark band on the column | R007: none visible | dark band 3.5 ft | low |
| C12 | Wheel supply station | p.672: wheel chutes just south of the radiator platform. R013 ("Applying wheels", looking north from the radiator platform): tiered wheel racks at left. If those racks stand in the mid-ground, they are north of the platform | chutes at s 262.8-268.8, south of the radiator bars | low |

## 7. State A chassis location (September 1913)

Evidence:
1. S001 p.135, leaf 158: until August 1913 each chassis was assembled in one location, with all
   components brought to it by hand.
2. S001 p.136, leaf 159: in September 1913 this was done on two lines of assembling floor space,
   600 ft long. The same page prints labour and output figures, which were skipped. The page image
   was not checked; the number is an OCR reading.
3. S143 p.442 (R057): the photograph was "taken in the assembling department". The text names no
   building or floor. The plate shows:
   - a long room of 15 or more bays;
   - square columns with flared capitals and a dark lower band;
   - a wall of tall multi-pane sash over a dark dado on one side;
   - an open floor strip along the window side.
4. The column type and finish match the John R room plates (flared capitals in R008, R011,
   R017, P168). The dark dado below the sash also appears in R009 (window wall, State B).
5. R007 (Feb 1914): old floor-level lines with chassis on wheels are still working beside the
   first high line in the John R room. The moving lines replaced the old assembly in place.
6. The Feb 1914 plan (S106 p.20) shows FINAL ASSEMBLY on the John R ground floor over about
   Y 208-585 (about 377 ft). That is shorter than 600 ft. The John R building (S004: about
   75 x 760 ft) is long enough for two 600-ft rows. So is Building A (about 865 ft), and no
   source excludes it.

**Best location: the ground storey of the John R building (Factory H), the same room as State B,
with two stationary rows running north-south along most of the building's length.**
Confidence 0.55, up slightly from 0.5 on evidence 4-5. What lowers it: no 1913 text names the
building, and the 600-ft rows do not fit the department line of February 1914.

What would raise it:
- a dated 1913 plan or Sanborn sheet;
- a captioned 1913 Ford negative from The Henry Ford (L04-L06) showing the John R facade
  windows or the drive-off;
- the S142 page images (AM v.38 leaves 884-889, held locally, OCR only checked here) for a
  sentence placing the "assembly floor".

## 8. Wheel chutes (G12), room ends, pendant lamps

**Wheel chutes.** S106 p.672 draws two small rectangles labelled "Wheel Chute":
- one between lines 1 and 2, one between lines 2 and 3;
- just south of the radiator platform. My scaling gives s about 266-273; the model's
  s 262.8-268.8 is within about 3 ft of that.

The form is not drawn: a rectangle of about 6 ft on the plan. Two plates bear on it:
- R013: wheels with white tyres in tiered racks beside the line, near the radiator platform.
- P168: a tyred wheel at lower right, beside the line.

S147 (c.1915-16, post-B) shows vertical chutes from the floor above, but that is later. Best
reading for April 1914: an opening or chute from above, landing wheels into racks at floor
level between the lines. Confidence: 0.6 for position, 0.3 for form. Open: whether the racks lie
north or south of the platform (C12).

**Room ends.** No plate shows either end wall of the John R room.
- North: columns continue north of door D on p.672 (architecture.md).
- South: the p.672 plan is cut off at the south.
- The p.20 department line is at about Y 208.
- The model's dark end cards stay an estimate. Confidence that either end is known: none.

**Pendant lamps.**
- R008, R012, R013, R016 and R017 show dome reflectors on drops between the column rows, of the
  same kind as R001 in the machine shop.
- In R017 a reflector hangs at about capital height (9-10 ft, `estimate` from the solve) between
  columns.
- Spacing appears to be about one per bay, but this was not measured.
- Confidence: 0.7 for form, 0.3 for spacing and height.

## 9. Findings

- F1. R017 looks downstream (north-west, about 45 deg west of north), from the west side of the
  line 1 starter deck, with the lens at about 4.6 ft. Medium.
- F2. In February 1914 the tank platform carried two pipe guard rails. Its deck stood higher than
  modelled, and the room's ceiling is probably higher than 12 ft. These are inputs for a later
  model version; nothing was changed.
- F3. The p.672 plan probably shows a second east-wall opening at about Y 411-428.
- F4. Columns carried painted numbers (R016, "15").
- F5. State A location: John R ground floor, 0.55.

## 10. Downloads that would help (owner's decision)

1. S001 HathiTrust scan (mdp.39015002059551) or another higher-resolution copy of pp.137-151.
   This would make solves possible for R009-R016 and P165-P168, and settle C1, C5 and C7.
2. The Engineering Magazine v.47 pages beyond p.676 and v.46: the 300-dpi halftones of the other
   chassis plates, for the same purpose.
3. The Henry Ford 1913 negatives (L04-L06, e.g. 84.1.1660): State A location and the drive-off.
4. Sanborn fire-insurance maps of Highland Park (1915 or later): door and wall openings of
   Factory H, the room ends and the stairs.
5. Benson Ford Research Center building drawings of the John R building: storey height, column
   size, wall openings.
6. A 1914 Ford parts price list or manual with the tank dimensions: decides R007 hypothesis A
   or C.
