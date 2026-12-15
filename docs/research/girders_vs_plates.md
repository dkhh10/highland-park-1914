# The 18 in E-W girders over the magneto bay compared with the eight scored plates (D145 a, b; D152)

Historian, branch `hist-girders`, 2026-12-15. Documents only: no geometry, camera, layout or
scorer file changed. **Nothing here is a ruling**; section 6 gives the conflict in the form of
`docs/decisions.md` for the chief architect.

Scripts (deterministic, no randomness, read only committed files):

- `docs/research/girders_scripts/common.mjs`: the model's overhead members, rebuilt from
  `world/layout/plant.json` the same way as `world/src/instances.ts` and `world/blender/build_env.py`
  (valley lines X = 483 + 19.846 n, girder rows Y = 41.5 + 20 m, girder underside 10 ft, depth
  18 in, flange 7 in; valley beams 11.5-12.55 ft, 6 in; row shafts 8.25 ft), cameras from
  `world/cameras/*.json` through `world/cameras/tools/solve_camera.mjs` `project()`.
- `docs/research/girders_scripts/project_girders.mjs`: prints, per plate, every visible run of a
  model girder, valley beam and row shaft (end points, range, apparent thickness in crop px) and
  every column within 80 ft. `--overlay` and `--zoom` write images to `build/` (not committed).
- `docs/research/girders_scripts/measure_overhead.mjs`: Part 1 band test of the plate along each
  projected member, with two controls; Part 2 Hough edges in the overhead window with the plan
  bearing each edge would have as a level member; Part 3 tracked members, line fits, level
  bearings, the rise each would need if it were E-W or N-S in plan instead, and R001's focal
  length sensitivity.

All pixel positions are crop pixels of the camera file's `photoCrop` (u right, v down) unless
"full scan" is said. Bearings are degrees from plant east toward north, 0-180: the line axis is
0, plant N-S is 90; the model's girders are 0 and its valley beams 90.

## 1. Where the 18 in E-W girders come from

**No plan, sheet or text gives the girders.** Their direction is inferred; their existence,
depth, height and spacing are estimates.

| Item in `plant.json` | Value | Source given there | What that source actually supports |
|---|---|---|---|
| `structure.bldg.shop.girder.type` | "shallow rolled or light plate girder spanning 20 ft between columns, across the valleys (E-W in the south-east block)" | none for the direction (inherits the ridge direction) | Direction = 90 deg from the ridge direction. The ridge direction is from S001 leaf 47 (below). |
| `girder.depth` 18 in, `flangeWidth` 7 in | 18 / 7 | `estimate`: "magneto_location.md §5 item 7: the photographs show girders and purlins, no deep trusses; 15-24 in deep, 18 in taken" | A photo estimate; no drawing or dimension. |
| `girder.underside` 10 ft (range 8-12) | 10 ft | `#magloc_heights` (magneto_location.md §2.2) | Photo estimate, "10 +- 2 ft". |
| `columnGrid.se` rowStart 41.5, rowPitch 20 | Y = 41.5 + 20 m | `estimate`: "20 ft estimate, 40 ft possible"; "Row origin chosen so that the magneto line (Y 151.5 ...) runs mid-bay between rows Y 141.5 and 161.5" | The two rows that flank the line (Y 141.5, 161.5) are placed by choice, not read. |
| `ridgeDirection` N-S for block `se` | N-S | `#s001_47_strips` | See below: this is the only drawn fact in the chain. |

**The sheet.** S001 (Arnold and Faurote 1915, public domain) leaf 47, printed p.24, the fold-out
"SECOND FLOOR PLAN OF FORD MOTOR CO. DETROIT, U.S.A." dated "FEB. 20 1914" in its title block,
with the book's caption "As of April, 1914, before the new shops were completed" (read on the
local crop `docs/reference/architecture/S001_leaf47_second_floor_plan_partial.png`, 1458 x 943;
already recorded in `docs/sources.md`, "S001 addition (north arrow and roof strips, leaf 47)").
Building: the one-storey machine shop's south-east block (X 483-741, Y 30-568 in the plant
frame), hatched as "SAW-TOOTH ROOF OVER MACHINE SHOP" with 13 glazing strips drawn plant N-S
(`magneto_location.md` §1.2, §2.1). **The sheet draws glazing strips only: no column, girder,
truss or beam is drawn on it.** Measured on the crop: no line other than the strip symbols and
room outlines inside the block.

**Does it cover the magneto bay?** Yes, in so far as the bay is known: the whole south-east block
is hatched, including the TRANSMISSION ASSEMBLY bay (X 503-627, Y 133-170), which
`magneto_location.md` §0 names as the best (low-medium) candidate for the line in 1913-14.
The magneto line's position in that bay is itself an estimate.

**Date against the plates.** The drawing (20 Feb 1914) is later than the State A plates R001
(NARA 1633486, 1913) and R108 (S001 p.19, leaf 40, 1913 pipe line), and earlier than or about
the same time as the State B plates (R002-R004, S001 pp.109-110, chain line; R110-R112, S001
pp.105-107, piston-and-rod job; the chapter's writer spent "three weeks of study and
photograph-taking", S001 p.104, leaf 127). The steel was erected in late 1911 (S343, S344, S347:
DPL Lazarnick prints dated 10-21-11 and 10-28-11), so the drawing's date matters little for the
frame; it matters for ducts, pipes and conveyors, which changed.

**Other sources on the girder direction (all already in `docs/sources.md`):**

- S343, S344 (DPL na007091, na007092, 1911, reference only): `hist_r16.md` §2.5 reads the main
  girders under the south-east teeth as running **plant N-S, parallel to the ridges**, "each
  tooth spanned E-W by its truss", confidence low-medium. S344's entry says "Tooth trusses on the
  near girder". This is the opposite of `plant.json`.
- S347 (DPL na007105, 1911): columns, girders, lattice sawtooth trusses; direction not read.
- S005 (1917 Noble postcard) and S106 (Engineering Magazine v.47 Apr 1914 p.20, ground plan
  dated Feb 1914): roof strips only; no structure.
- `magneto_location.md` §2.3 (2026-12-09): "in R001 a girder runs roughly parallel to the line
  ... Painted sectional marks ('X') on girders." Section 3 below measures that member and finds
  it **not** parallel to the line.

## 2. What each plate shows overhead at the projected girders

Projection: `project_girders.mjs`; band test: `measure_overhead.mjs` Part 1. Band test
controls (members the plates do show): R112 band, 16 px, contrast median +74.6, light 100 %,
offset scan peaks at 0 (`-3.7 -14.3 -61.9 2.1 74.6 15.8 -41.4 -16.1 0.4`); R004 member A, 7 px,
median +4.9, light 40 %. A lit member of 10 px or more at the projected place gives a clear
positive median with a peak at offset 0.

| Plate | Date, state | Model girders in frame (crop px; apparent depth) | What the plate shows there | Band test (median; offset scan) | Verdict |
|---|---|---|---|---|---|
| R001 | 1913, A (NARA 1633486, full scan 3916 x 2826) | Y 161.5: (2556.6, 1.6) to (3915.7, 528.7), 65-214 px, 42-138 ft. Y 181.5: (12.6, 44.1) to (3533.0, 603.4), 42-194 px | Upper right: lit grey roof underside crossed by a broad member that runs almost level across the frame (section 3), not along the projected 21 deg image angle. Y 181.5 runs through lamps, drop cords and men's heads | Y 161.5: +1.4, light 24 %, dark 12 %; flat. Y 181.5: +1.4, light 38 %, dark 37 % | Y 161.5: **not seen, should be visible** (lit area, 65-214 px). Y 181.5: not separable from clutter |
| R002 | spring 1914, B (S001 p.109, leaf 132) | Y 141.5: (308.0, 0.3) to (181.6, 75.9); Y 161.5: (13.0, 0.3) to (139.4, 75.9); 3-24 px | Top v 0-30 uniformly dark; a thin near vertical pipe at u 55-58 | +2.8 and +2.3; flat | **Too dark to tell** |
| R003 | spring 1914, B (S001 p.110 upper, leaf 133) | Y 181.5: (0.5, 30.1) to (588.3, 0.2), 17-27 px, 39-63 ft | Dark overhead above the sheets (sheet top at v about 34); no lit member | +2.1; rises toward negative offsets (sheet edge) | **Too dark to tell** (and partly behind the sheets) |
| R004 | spring 1914, B (S001 p.110 lower, leaf 133) | Y 141.5: (280.7, 137.7) to (41.5, 0.3), 8-54 px, 19-125 ft. Y 161.5: (384.6, 137.8) to (677.8, 17.0), 8-49 px. Column (582.23, 141.5): u 117.2, 16.5 px, girder underside v 42.5, top v 4.7 | Upper left lit: members A and B at bearing 126-130 (section 3) cross the place; the left column (u 112-114) is lit and unbroken up to v 0 (about 12 ft at its range), with no girder framing into it. Upper right dark with thin light members (R1, R2) | Y 141.5: -0.8, light 36 %, dark 30 %; flat. Y 161.5: +0.8; flat | Y 141.5: **not seen, should be visible.** Y 161.5: **not seen**; dark background, so a dark-painted girder is not excluded |
| R108 | 1913, A (S001 p.19, leaf 40) | Y 161.5: (3.8, 15.6) to (652.1, 248.2), 7-74 px, 18-186 ft. Column (562.38, 161.5): u 136, 24.3 px, girder underside v 61.2 | Sloping glazing lit from behind, with lattice members in silhouette (v 0-60), and a long light "dashed" member with lamps (v 105-160). The projected girder crosses lit glazing and the dark band below with no silhouette and no band. The plate column (u 125-145) runs up to about v 10 | 0.0, light 17 %, dark 17 %; flat | **Not seen, should be visible** (backlit; a 7-74 px member would silhouette) |
| R110 | spring 1914, B (S001 p.105, leaf 128) | All girder runs beyond 85 ft, inside v 0-14 (frame top 1.9 deg above the horizon); Y 161.5: (201.2, 0.0) to (324.2, 13.3), 6-13 px | Men and benches; the strip v 0-14 is background | not tested (outside the window) | **Not in frame / too far** |
| R111 | spring 1914, B (S001 p.107, leaf 130) | Y 161.5: (157.8, 0.3) to (590.6, 69.0), 7-35 px, 32-166 ft | Dark overhead, a few glazing panels at top right | -2.4, light 0 %, dark 14 %; flat | **Too dark to tell** |
| R112 | spring 1914, B (S001 p.107 lower, leaf 130) | Y 161.5: (22.2, 0.9) to (753.8, 114.1), 9-49 px, 22-117 ft. (Row Y 141.5 passes above the camera, out of frame) | Dark overhead with scattered lit pulleys and belts; the lit band (v = 37.2 - 0.0205 u, u 480-700) lies 50-70 px above the projected girder at the same u; the post (u 450-469) is lit across v 48-121, where the girder would pass behind it | +0.3, light 26 %, dark 11 %; flat | **Not seen**; a girder lit like the band would show; a dark one is not excluded |

Valley beams (N-S, 11.5-12.55 ft): no plate gives a positive band test at a projected valley
beam either (Part 1). One near match: in R108 the long dashed member lies within 3-7 px of the
projected valley beam X 582.23, (768.7, 100.6) to (2.6, 158.1); but R108's camera solve used that
member as its N-S vanishing direction (`R108.json` notes), so the match in direction is not
independent; its height is (section 3).

**Summary of section 2.** In the three plates where the overhead at the projected place is lit
(R001, R004 upper left, R108), no member is seen where the model's 18 in E-W girders project,
although at 7-214 px they would be among the largest objects in the frame. In four plates the
place is too dark or out of frame (R002, R003, R110, R111); in two the background is dark
(R004 upper right, R112), so only a light-painted girder is excluded there.

## 3. What the plates do show overhead (measured)

`measure_overhead.mjs` Part 3 (tracked ridge of brightness, line fit):

| Plate, member | Line fit (crop px) | Bearing if level | Rise needed if E-W in plan / if N-S in plan |
|---|---|---|---|
| R001 broad member with the painted "X" (lit lower strip) | v = 381.3 - 0.0543 u, u 2700-3850, rms 8.3 | **84.5** (hfov 35: 73.1; 45: 90.5; 51: 95.9) | +5.9 deg toward east / -0.6 deg |
| R001 short light bar 1 | (3050, 67.3) to (3125, 103.7), rms 1.4 | 0.3 (E-W) | -0.2 / 27.4 |
| R001 short light bar 2 | (3355, 208.2) to (3415, 236.6), rms 0.5 | 179.9 (E-W) | 0.0 / 26.9 |
| R004 member A | v = 2.3 + 0.1496 u, u 150-325, rms 2.4 | 130.3 (Hough edges 124.2, 131.5) | -9.7 / -8.3 |
| R004 member B | v = 64.1 + 0.0823 u, u 150-325, rms 0.4 | 125.9 (Hough 132.9) | -6.3 / -4.5 |
| R004 thin member R1 (upper right, rising to the right) | (500, 37.8) to (590, 23.5), rms 2.5 | 42.6 | -8.4 / +9.2 |
| R004 thin member R2 | (370, 19.8) to (420, 5.9), rms 2.2 | 35.4 | -11.2 / +15.7 |
| R112 band | v = 37.2 - 0.0205 u, u 480-700, rms 2.0 | 123.2 (r112_camera_resolve.md: 121-124) | +7.8 / +5.1 |
| R108 dashed member | v = 163.2 - 0.0729 u, u 420-740, rms 2.1 | 89.8 (direction assumed by the solve) | +10.5 / 0.0 |

Readings:

1. **R001's "X" member is not parallel to the line.** Its image slope at u 3400 is -0.054; a
   level E-W line there would have +0.509, a level N-S line -0.044. R001's yaw was solved from 16
   line-structure segments (rails, trough rims, bench edges; `R001.corr.json` observation 0), not
   from the overhead, so this is independent of the member. Level, it runs N-S (84.5; 73-96 over
   the focal lengths the solve leaves open). The alternative is an E-W member rising 5.9 deg to
   the east, which is much flatter than a sawtooth back slope. If the member stands on the
   modelled valley line X 582.23 it is at Z 9.5 ft, 55 ft from the lens (Y 158.6); on X 562.38 at
   7.5 ft; on X 602.08 at 11.5 ft. **A N-S member at about the modelled girder height on a column
   line fits; this is what `hist_r16.md` §2.5 reads in the 1911 construction photographs.**
   `magneto_location.md` §2.3's "parallel to the line" is not borne out by this measurement.
2. R001's two short light bars are E-W if level (slopes 0.486 and 0.473 against 0.474-0.477 for
   E-W). They are 60-75 px long in the full scan; E-W ties, purlin ends or bracket
   flats fit; they could also be knee braces, which are not level, and then the bearing means
   nothing.
3. **The R004/R112 diagonal is level, not a sloping E-W member.** As E-W members, R004's A and B
   would have to fall 6-10 deg toward the east and R112's band rise 7.8 deg toward the east;
   if they are one member (P 0.4, `r112_camera_resolve.md`) that is a contradiction, and even
   as two members it needs two girders sloping in opposite senses. As level members all three
   give 123-130 deg, and the earlier triangulation put the member at 9.4-9.6 ft at both ends.
4. **A second family in R004.** R1 and R2 give 35-43 deg if level. The two families are 81-95
   deg apart in plan. An X-brace in a 19.85 x 20 ft bay has diagonals at 45.2 and 134.8 deg
   (89.6 deg apart); in a 19.85 x 40 ft bay at 63.6 and 116.4 deg. The measured pair sits 5-10 deg
   below the square-bay pair, which a 5-10 deg error in R004's yaw would cause; R004's yaw was
   kept by D144 and I have not tested it here. R1 and R2 are thin and could be belts (not level),
   so this is a weak reading.
5. R108: the dashed member lies, if on the valley line X 582.23, at Z 11.2 ft (38 ft from the
   lens), inside the model's valley beam (11.5-12.55 ft) within 0.3 ft. Its direction is not an
   independent test (assumed N-S in the solve), but its height is.
6. R108's glazing (v 0-60) carries lattice members in silhouette. A lattice in the plane of the
   steep glazed face would be a truss running N-S, parallel to the ridge; I did not measure the
   lattice's plane, so this is an observation, not a result. `hist_r15.md` (R108 row and K3)
   keeps open that this glass and its lattice trusses are Craneway No. 1's roof seen far ahead,
   since R001, R004 and S147 show low knee-braced girders, not lattice trusses. That does not
   change the verdict in section 2: an E-W girder at Y 161.5 would stand in front of whatever
   glass this is, 18-186 ft from the lens, and would silhouette against it.
7. `hist_r15.md` (R001 row) also notes "diagonal members" in R001's top right. I did not track
   them. Part 2 found one long R001 edge off the two grid directions, at bearing 51.0 if level,
   (694.7, 242.8) to (915.5, 154.6) full scan, in the pulley area at upper left; it may be a belt.

## 4. What the diagonal member can be

Measured facts to test against: level within the triangulation (9.4-9.6 ft at both ends), bearing
123-130 deg, apparent width 7 px in R004 (member A, about 2-4 in at its range) and 14-19 px in
R112 (about 8 in at 24 ft, r112_camera_resolve.md band/post ratio 0.94-1.29), lit from below,
ends at a vertical object at its north-west end (R112), and a second family at 35-43 deg in R004
(weak).

| Reading | For | Against | Weight (mine, subjective) |
|---|---|---|---|
| D1. **Structure: horizontal (plan) bracing** in the bottom-chord plane of the roof, one diagonal of an X-brace per bay | Level; bearing between the 20 ft and 40 ft bay diagonals (134.8, 116.4); a second family about 90 deg away in R004, as an X-brace has; sawtooth roofs with N-S girders on columns commonly need plan bracing | No source on disk names bracing in this shop (searched for "brac" in the S001 OCR, which gives only vehicle parts and hand tools, and in `periodicals.md`, `hist_r15.md` and `hist_r16.md`, which give only the main craneway's open X-braced sides, S001 p.419, leaf 444, row B6 of `hist_r15.md`); rod bracing is usually thinner than 8 in; the bearing is 5-10 deg off the square-bay diagonals | low-medium |
| D2. **Piping or duct** (air, water, gas, heating) | Level runs; R112's post read as a drop at its NW end (D152); S142 (Colvin, American Machinist 8 May 1913 p.760, read on the image by the author of `periodicals.md`, not re-read): heating "by overhead hot-air ducts in the old part" | The same sentence continues "but in the new portion it comes up around the steel columns" (`periodicals.md` §(vi)). The south-east block was the newest part of the machine shop in May 1913 (steel 1911, roof Jan 1912, S343-S346), so if the magneto bay is there, S142 argues **against** overhead hot-air ducts in it. Diagonal pipe runs across a column grid are unusual. 8 in is large for anything but a duct or main | low-medium |
| D3. **Line shafting or a shaft hanger rail** | Thin and level; shafting is everywhere in these plates | Shafts must run parallel to the machines they drive; a shaft at 125 deg to the line and the grid has no driven row along it in any plate | low |
| D4. **Conveyor or chute** | S001 p.283 (leaf 306, OCR, not checked on the image): brake bands carried by "an endless belt placed on the roof beams" | That belt is in the motor-assembling department (OCR "11)2 feet long", probably 192), for brake bands, described for mid/late 1914 (after the plates); gravity chutes slope and the member is level | low |
| D5. **A sloping E-W girder or rafter** (the model's girder seen in perspective) | none beyond its existence in the model | Section 3 reading 3: opposite slopes from opposite sides; the level reading is consistent in both | very low |

## 5. The vertical object at the north-west end in R112

Measured facts (`r112_camera_resolve.md`, D145, D152, and section 2 here): u 450-469 (17-19 px),
lit v 48-121, a dark mark at v 87-93, a sharp lower end at v 121; below it only a thin line
drifting left (u 456 to 450, v 130-160). At D152's position (583.28, 150.78) it is about 24 ft
from the lens and spans about 9.3 ft down to 6.0 ft; width about 8 in. The nearest modelled
column (602.08, 161.5) projects at u 476, 9.2 px wide; the post's width gives 23-25 ft, so a
column there needs the camera about 9 ft south (D145). In R004, D152 found a pale area whose left
edge (u 341) and lower end (v 143) coincide with the drop as modelled (u 339, v 142). In R111 the
render shows a dark vertical where the plate shows no lit post (D152).

| Reading | For | Against | Weight (mine) |
|---|---|---|---|
| P1. **Pipe or duct drop** (D152, as built) | Sits at the member's NW end; open lower end at about 6 ft with a mark (flange or joint) at v 87-93; the R004 pale-area coincidence | 8 in is large for a service drop (`r112_camera_resolve.md` §7 size conflict); S142's "new portion" sentence above; R111 shows no lit post where the model puts it | 0.35 |
| P2. **Shaft drop hanger** (a cast frame hanging from the overhead to carry a line shaft at about 6-7 ft) | Drop hangers are short (2-4 ft), wide (8-12 in frames) and end in mid-air, which matches the 3.3 ft lit length and the sharp lower end; the thin line below could be a belt | It would need a shaft at its foot, along some bearing; no shaft is measured there; a hanger at the end of a diagonal member is odd unless the member is a hanger rail | 0.2 |
| P3. **A column** (the grid column, with the camera moved) | Columns are the commonest vertical overhead objects; its width fits an 8 in column at 23-25 ft | The sharp lower end at v 121 with no continuation to the floor (unless men or benches hide it, which I did not check below v 160); the identified column is 23-25 ft away by width but 47 ft by the pose | 0.15 |
| P4. **Something else** (a hood or exhaust drop over a bench, a timber post on a bench, a sign board seen edge-on) | Benches of the piston-and-rod job stand below; R112 is a flash plate with many near objects | No specific evidence | 0.3 |

## 6. The conflict in the form of `docs/decisions.md` (for the chief architect; not ruled here)

**Conflict: main girder direction over the magneto bay (D145 a; D086 ruling 5's queued item).**

- **Reading G1 (the model).** 18 in girders at 10 ft run E-W on rows Y 141.5 and 161.5, across
  the N-S valleys. Evidence: inferred from the N-S ridges on S001 leaf 47 (20 Feb 1914; strips
  only, no structure drawn) plus the generic rule "girders across the valleys"; depth, height and
  rows are estimates (`plant.json`). Against: in the three plates where the place is lit (R001,
  R004 upper left, R108) no member is seen where these girders project, at 7-214 px; the member
  in R001 that `magneto_location.md` read as parallel to the line measures N-S.
- **Reading G2.** The main girders (or lattice girders under the steep glazed face) run N-S on
  the valley column lines, about 9.5-11.2 ft; one truss per tooth spans E-W between them; E-W
  members are trusses or ties, not 18 in girders on the line's flanks. Evidence: `hist_r16.md`
  §2.5 on S343/S344 (1911, low-medium); R001's "X" member N-S if level, at 9.5 ft if on X 582.23;
  R108's dashed member at 11.2 ft on X 582.23 (height independent, direction assumed); R001's
  short E-W bars. Against: no dimensioned drawing; R001's member could be an E-W member rising
  5.9 deg; the cameras are low to medium confidence.
- **Diagonal member (D145, D146, D152).** Level, bearing 123-130, about 9.4-9.6 ft. Readings D1
  plan bracing, D2 piping/duct, D3 shafting, D4 conveyor (section 4). Under G2, D1 fits best
  geometrically; under the present model, D2 is what D152 built.
- **Post (D145 b, D152).** Readings P1 pipe/duct drop, P2 shaft drop hanger, P3 column with the
  camera moved, P4 other (section 5).
- **What would settle it.** (1) A framing plan or section of the 1911-12 machine shop addition
  (Albert Kahn's office or Ford's plant engineering; if they survive, the Benson Ford Research
  Center, The Henry Ford, is the first place to ask; not located in this run). (2) Larger scans
  of DPL na007091, na007092 and na007105 (S343, S344, S347), whose bare steel shows the girder
  direction directly. (3) The July 1914 Engineering Magazine prints of R004 and R112 (only under
  `docs/research/protocol_em_july1914_photos.md`; not opened here), which may resolve the dark
  areas in R004's upper right and R112. (4) The HathiTrust copy of S001 (`mdp.39015002059551`)
  pp.105-110 and p.19 halftones, for the same reason. (5) For the post: any second view of the
  piston-and-rod bench from the north or east.
- **Confidence (mine).** That 18 in E-W girders stand on rows Y 141.5 and 161.5 as modelled:
  about 0.15. That the main girders run N-S (G2): about 0.5. Neither is above medium while the
  cameras that test them are low to medium (R001 low-medium, R108 medium, R004 medium-low,
  R112 low).

## 7. What I did not do, and limits

- No geometry, camera or layout file was changed; no render was made; the R112 post's lower
  surroundings (v > 160) were not examined.
- R004's yaw was not re-tested; the second-family reading (section 3, item 4) depends on it.
- The lattice plane in R108 was not measured.
- R001's focal length sensitivity holds yaw and pitch fixed (a re-solve would move pitch a
  little); the solve's own hfov variants were not re-run.
- The July 1914 photographs were not opened; S001 leaves 150-175 were not opened; nothing was
  downloaded; no web lookups were made.
- S001 p.283 (leaf 306) was read in the OCR only. S142's heating sentence is cited from
  `periodicals.md`, not re-read.
- The band test reads crop pixels of halftones (R002-R004, R108, R110-R112) and one print scan
  (R001); a dark-painted girder against a dark roof gives no contrast, which is why those cells
  say "not excluded".

Reproduce: `node docs/research/girders_scripts/project_girders.mjs` and
`node docs/research/girders_scripts/measure_overhead.mjs` from the repository root (Node with
`sharp`, as already used by `world/cameras/tools/`).
