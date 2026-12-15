# Check 4: the twelve reference photos without a solved camera (task B of D137 ruling 5)

Historian, 2026-12-15, branch `hist-plates` (Opus 5.5). Documents only: no camera file, code,
geometry, scorer or checklist was changed; no camera was solved here. No web request, no
download. Not read: `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
`docs/research/d001_evidence.md`. Labels: **[seen]** in the plate, **[inferred]**, **[n.d.]** not
determinable.

## 1. Which twelve

The checklist names a count, not a list: "Reference set: at least 20 period photos in
`docs/reference/` with estimated camera position, lens and time of day" (`quality_checklist.md`
check 4). D020 (owner ruling) counts across the whole project. No committed file lists "the 20".
The scorer counts files `world/cameras/R<digits>.json` at the top level only
(`scorer/checks/check4_visual.ts`, line 267) and passes at `MIN_PHOTOS = 20`.

The eight scored plates are R001, R002, R003, R004, R108, R110, R111, R112. The twelve below are
the photographs that already carry a camera file or a written camera estimate and are not
scored, taken in that order:
- camera file at the top level, not scored: **R006** (1);
- camera files in `world/cameras/slice2/` (not seen by the scorer), all marked unsolved:
  **R007, R008, R011, R013, R016, R017, R023** (7);
- "roughly placed" in `docs/research/matched_cameras_slice2.md` §3 without a file:
  **R009, R012, P165, P168** (4). P165 and P168 are provisional labels for S001 leaves 165 and
  168; they need R ids before the scorer can count them.

If the chief architect means a different twelve, sections 3 and 5 still apply photo by photo.

**July 1914 protocol.** None of the twelve falls under `protocol_em_july1914_photos.md`. The
photographs it covers (S106, HathiTrust seq 581-583, the three magneto-line plates) are the same
negatives as R002, R003 and R004, are not on disk, and were not opened. They would not add to the
count (same photographs).

## 2. Table

Rights: every S001 plate is PD-ship (US publication 1915); R017 is LoC print 755, "no known
restrictions", also printed in S001 (PD-ship); R023 is NARA "Picturing the Century" print 917,
same negative as S001 p.151 lower (PD-ship); S106 v.47 (Aug 1914) is PD. No rights blocker in the
twelve.

"Room built" = what the world builds today (`world/layout/plant.json` bldg.johnR.finalAssembly,
`chassis_B.json`, `world/src/chassisLayout.ts`): the John R ground-storey room for State B
(Y 203-643) with columns, flared capitals, east facade with steel sash in 20-ft bays, door D,
three lines, tank platform with two pipe rails on its south edge, radiator platforms, dash
platform, wheel chutes and wheel racks, engine conveyors, roller frames over the starter pits,
drive casings, west-wall shafts. **Not in today's renders: chassis and men** (the critic's
`renders/round-14/slice2/R017est_r12_r14.jpg`, seen; round 14 N6 f "the room still has no men").

| Id | Source, page, leaf | Shows [seen] | State | Part of plant | Room built? | Camera now | What blocks a matched camera | Sort |
|---|---|---|---|---|---|---|---|---|
| R017 | LoC 755; = S001 p.148 upper, leaf 171 | chassis leaving the rails onto the roller-slat deck; chassis on own wheels beyond; drive casings at left; four flared columns; overhead shaft and pulleys | B- (Feb-June 1914, 0.7) | John R room, run-off end | yes (no chassis, no men) | file in `slice2/`, analytic and column-only estimates (`r017_camera_distance.md`) | no full 3-D solve yet (lens height, pitch, roll); F2 (built drive casing about 3 ft off, frozen until the slice 2 judgement, D108) affects the render, not the solve | solvable now |
| P168 | S001 p.145, leaf 168 | elevated view down a line, row of five or more flared columns receding, bright window band at upper left, men and chassis | B (spring 1914, 0.6) | John R room, south of the radiator platform | yes | none (dossier: roughly placed) | not attempted; needs an R id | solvable now |
| R011 | S001 p.143, leaf 166 (printed sideways) | elevated NW view along the lines north of the tank platform; one row of six or more flared columns, a second row; far-left wall with a sash window over a dado | B (0.6) | John R room, north of the tank platform | yes, but west wall built solid (C9, D107 ruling 3 open) | file in `slice2/`, first guess | not attempted; wall identity (west or south) open, which the solve itself would decide | solvable now |
| R013 | S001 p.146 lower, leaf 169 | elevated view north from the radiator platform; two flared columns; tiered racks of white-tyred wheels at left; pendant lamps | B (0.6) | John R room, radiator platform | yes | file in `slice2/`, first guess | not attempted; C12 (racks north or south of the platform) open, which the solve would decide | solvable now |
| R009 | S001 p.141 upper, leaf 164 | "Mounting Chassis Frames on Springs", caption "View looking southeast, toward the gasoline-tank platform"; frames stacked at left; two columns (one flared); in the background **tanks standing on end in tiers behind two horizontal pipe rails** | B (0.6) | John R room, side line (frames with springs) north-west of the tank platform | yes (side lines 1 and 2 in `chassis_B.json`) | none | not attempted | solvable now |
| P165 | S001 p.142, leaf 165 | elevated view along the line start; tanks in tiers on the tank platform at right and centre; flared and square columns; men at frames | B (0.6) | John R room, line start | yes | none | not attempted; needs an R id; the page prints chassis output text (crop the photo only) | solvable now |
| R008 | S001 p.138, leaf 161; S106 v.47 p.675 at 300 dpi | rails of a high line, chain not yet stretched, no chassis; mufflers piled at left; flared columns; pendant lamps | B- (Feb 1914, 0.8): construction | John R room, north of the tank platform | yes (finished lines, not construction) | file in `slice2/`, first guess on the superseded line-2 reading | H1 (near line = line 1) leaves a failing leg-height check; C7 | solvable now (conditional) |
| R012 | S001 p.146 upper, leaf 169 | "Applying Radiator to Chassis", "Looking southward, showing radiator platform": deck with a row of radiators at upper left, inclined tread slide, one flared column, window wall at upper left, pendant lamp | B (0.6) | John R room, radiator platform | yes | none (dossier: on the platform, Z 12-13) | not attempted; station read differs (below) | solvable now (low) |
| R016 | S001 p.148 lower, leaf 171 | "Filling Radiator and Starting the Motor": chassis side-on at the starter, bright sash wall behind, a column with "15" painted near its top, men | B (0.6) | John R room, starter section | yes (pits, roller frames; friction drive not checked) | file in `slice2/`, first guess | not attempted; few features (one column, the sash wall, one car) | solvable now (low) |
| R023 | NARA print 917; same negative as S001 p.151 lower, leaf 174 | outdoors on John R Street: timber gallows frame and inclined body chute, body lowered on ropes onto a chassis, about nine men, platform trucks, brick setts, four storeys of facade with pivoted ventilators open | B (spring 1914, 0.7) | John R Street side of the John R building, body chute | **no**: body chute, gallows frame, street surface and track, trucks not built; facade above the ground storey not built to this detail | file in `slice2/`, first guess | the photographed subject is not built | after a named build step |
| R007 | S001 p.137, leaf 160; S106 v.47 p.674 at 300 dpi | "Construction of Chassis-Assembling Line of Elevated Rails": idler at the south end, tank platform with tanks in tiers and two pipe rails, old floor-level lines with chassis on wheels at left | B- (Feb 1914, 0.8): construction | John R room, south end of the lines | yes (finished lines; no old low lines) | file in `slice2/`, between the two dossier solutions | two self-consistent solutions (A: HFOV 48, platform at s 24-28; C: HFOV 22, platform at its June 1914 place s 50.7-54.9); deciding needs the tank size (download item 6 of D114) or the Feb 1914 platform position (C4) | blocked (download, or a ruling) |
| R006 | S001 p.285, leaf 308 upper | combined transmission-and-magneto line with chain elevator; glazed sawtooth roof from below; one man | post-B (mid/late 1914) | one-storey motor-assembling floor, position unresolved | shell only; the elevator is a background group placed relative to this camera (circular, F8 of `matched_cameras_slice1.md`) | top-level file, low | post-B date; circular subject; position unresolved (S001 "south of the two motor-assembling lines" against the Feb 1914 plan); excluded from the count under D020 | blocked (Dennis) |

## 3. Solvable now from sources on disk

Common to all nine: the solver and tools are committed (`world/cameras/tools/solve_camera.mjs`,
`plate_edges.mjs`, `plate_grid.mjs`; `docs/research/r017_scripts/solve_r017_plan.mjs`); the plan
is on disk (S106 v.47 p.672, `docs/reference/architecture/EM1914-08_p672_chassis_assembly_plan.jpg`,
and the 300-dpi page `EM_v47_seq0748.pdf` in the git-ignored raw folder); the grid is column rows
at X 792.917 and 767.917 at 20 ft along the lines with the phase "a column line 4 ft (+-2) south
of the south end of the rails" (S106 p.672, `docs/sources.md` S106 addition), east wall inside
face X 818. "Solvable" here means a solve is justified by the features in the plate; **none was
attempted in this pass and the outcome is [n.d.]**. A scored pair from any of them also needs
chassis and men in the room's renders, which is a build step common to all slice 2 views, and
the file moved to the top level with an R id (the chief architect's step).

**R017 (expected medium relative to the grid).** Start from the column-only solve (X 809.6,
Y 546.7, heading 316, HFOV 63; `r017_camera_distance.md` §2) and add what §8 says was not done:
free lens height, pitch and roll. Use the column centres and the capital-flare bottoms of the
middle row (M1 at 792.917, 563.3 and the columns beyond), the horizon (v about 585 on the 1536-px
LoC master), the roller-slat deck edge and its top (about 1.0 ft), and the rails' end. Leave the
wheel size out (it is an estimate). C6 (row offset 5.5 against 7.4 ft) and F2 (the built drive
casing in front of M1) stay open and are rulings, not solve inputs.

**P168 (expected low-medium).** Render the photo area only from the S001 raw PDF (leaf 168). A row
of at least five flared columns receding at 20-ft pitch gives the vanishing point, the scale and
the phase along the row; the bright window band at upper left is the east wall (looking south,
left is east [inferred]), giving X 818 and the 20-ft sash bays; the camera stands on the
radiator platform (caption "Looking southward from radiator platform", dossier §2) at deck
height plus eye height, at about Y 500-506. Decide which row is in view from which line the
camera looks down.

**R011 (expected low-medium).** Rotate the sideways page; use one full row of flared columns (six
or more in frame) and the second row for depth, the rail lines for the vanishing point and the
horizon, and the caption heading (NW). Leave the far-left wall's identity open as an output: if
the solve puts the camera looking north-west with that wall on the west column-row side, the
plate shows a sash window in the west wall that the room builds solid (C9); if it is the south
wall, C9 closes the other way. The camera stands raised (dossier 10-12 ft); the column bases and
capitals give the height.

**R013 (expected low-medium).** Two flared columns of one row (centre and right), their capital
bottoms (built 9.25 ft, C1 open), the line rails' vanishing point, and the camera on the radiator
platform deck looking north (caption). The tiered wheel racks at left then fall either north or
south of the platform, which decides C12.

**R009 (expected low-medium).** My reading differs from the dossier on one point: the "window
wall with high multi-pane sash" in the background is **tanks standing on end in at least two
tiers behind two horizontal pipe rails** [seen on a 3x crop of leaf 164 upper, x about 400-700 of
the page], matching the caption ("toward the gasoline-tank platform") and R007's two-tier tanks
and two pipe rails (C3). Confidence of this reading: medium-high. Use the platform's north edge
(built, s 50.7-54.9, deck top 7.0 ft; C2 says R007 reads 8.4-8.7 ft), the rail heights, the two
columns, and the side line's frames (side line 1, `chassis_B.json`). The deck height read from
this plate is also evidence for C2.

**P165 (expected low-medium).** S001 leaf 165, photo area only. The tank platform with tiers of
tanks (right and centre) and a large flared column at centre are the anchors, as for R009, from
the opposite side. Holdout care: the page prints a sentence with a chassis output figure directly
above the photograph. While locating the photo I saw a fragment of that sentence on a crop; I
recorded no figure and deleted the crop. Whoever solves P165 should render only the plate area,
cropped below the text block.

**R008 (expected low-medium, conditional).** Use the 300-dpi S106 p.675 copy on disk
(`EM_v47_seq0751.pdf`, git-ignored raw folder). Four projectively regular columns of one row,
the east wall plane X 818 and the rails give H1 (near line = line 1, camera about 1 ft inside the
east wall; `matched_cameras_slice2.md` §4.2). The open point is the failing leg-height check:
re-read which rail stand legs are which on the 300-dpi page before solving. Content warning: the
plate shows February 1914 construction (no chassis, chain not stretched, mufflers on the floor);
under D012 it still counts and scores what the render shows, and the render of State B cannot
show that content.

**R012 (expected low).** My station reading differs from the dossier (which puts the camera on
the platform at Z 12-13): the radiator deck with its row of radiators and the inclined tread slide
are ahead of the lens, at or just above the horizon, and the view looks slightly down on chassis
tops at left [seen]. So the camera stands north of (downstream of) the radiator platform at
about deck height, not on it [inferred, low]. Anchors: the east-wall sash at upper left (looking
south, left is east), the one flared column, the deck edge (built radiator platforms at about
Y 500-506).

**R016 (expected low).** Camera west of the line facing east (dossier: car nose left, flow south
to north). Anchors: the bright sash wall behind = east facade at X 818 with 20-ft bays and its
mullions (horizontal scale and horizon), the column with "15", the floor line at the wall, and
the starter section (s 327-359.5). The car's wheelbase (100 in) is a cross-check, not an input.

## 4. Solvable after a named build step

**R023.** Build step: the John R Street exterior at the body chute (slice 2 drive-off and slice 5
scope): the timber gallows frame and inclined chute with its platform and rails, the facade of
the John R building above the ground storey at matched detail (pivoted ventilators, piers,
spandrels), brick setts and the chassis track, platform trucks. Today the facade is built for the
ground storey of the room only and the rest of the building is backdrop LOD (plant.json
bldg.johnR). Then the camera is solvable from the facade grid (20-ft bays, two-point perspective
converging right), lens about 1.7 m, morning sun on the east face (`photo_index.md` R023). The
storey heights the solve needs touch C1 (clear height), which the plate would also measure.

## 5. Blocked on a download or on Dennis

**R007 (download, or a ruling).** Both solutions fit the plate (A 9.6 px rms, C 7.0 px rms). The
tie-breakers are not on disk: a 1914 parts list or manual with the Model T tank dimensions (D114
download item 6), or a dated February 1914 plan showing the tank platform (C4). Alternatively the
chief architect may rule that the June 1914 platform position (p.672) held in February, which
selects C; that is a ruling, not evidence. The plate also shows construction (as R008).

**R006 (Dennis, and a source).** Excluded from the count under D020 (owner ruling; F8: the
elevator was placed relative to this camera, so a match proves nothing). It is post-B. Its
position on the plan is unresolved (the earlier passes found S001 "south of the two
motor-assembling lines" in conflict with the Feb 1914 plan; I did not re-search). Re-admitting
it is Dennis's; a non-circular camera needs a positional source not found on disk.

**Count: solvable now 9 (R017, P168, R011, R013, R009, P165, R008, R012, R016); after a build
step 1 (R023); blocked 2 (R007, R006).** If all nine solved, the project count would read 17
top-level cameras (8 + 9), still short of 20; adding R023 after its build gives 18.

## 6. Stand-ins: what the checklist's wording permits

- **Wording.** "At least 20 period photos in `docs/reference/` with estimated camera position,
  lens and time of day". It names no slice, room or state. D012: "Photographs of scenes not yet
  built count in the set and score what the render shows". D020: the 20 are judged across the
  whole project; each slice gate uses the photographs that exist for its scope. So other
  public-domain period plates may join the set if they get a real estimated camera and are scored
  like the rest. That is within the wording, not a weakening.
- **Limits that keep it honest.**
  1. One photograph counts once. Two prints of one negative are one photo: R015 = R017, R022 =
     R023, the intern copies = their S001 scans, the July 1914 EM magneto plates = R002-R004.
  2. The choice of stand-ins should be fixed by a rule written before any render is made (for
     example: every in-state public-domain plate of a built area whose camera reaches the solved
     bar), not by which plates look easiest to fool the critic with; picking the easiest pairs
     would bias the fool rate.
  3. A stand-in whose subject is not built still scores what the render shows (D012); it adds to
     the count, not to the score.
- **Candidates already on disk, built areas first.**
  - John R room (built structure): R018 (LoC print 197, chassis coming off the line on their own
    wheels; date late 1913 to early 1914 at 0.4, so its state must be read first); R010 (press at
    the north end of the frame-and-springs line; close view, dossier "not usable"); R014 (man in
    the pit; close); P167 (lowering the motor from the hoist rails, close, looking SW). R025
    (motors trucked to the line) is in the room, but its caption carries a rate (holdout care).
  - Slice 1 shop (built: shell, shafting, magneto line, background piston benches): R028
    (S001 p.111, leaf 134, "Assembling Transmission Casings", State B, the same department and bay
    as the magneto line; benches not built); R113 to R116 and R029 to R031 (motor-assembly lines,
    May 1914, shell only). R109 is post-B (Aug 1914) and falls under the same question as R006.
  - Not built today: R117, R118, R038 (cylinder machining), R039, R040 (machine shop), R041
    (craneway), R019, R020, R021, R024 (John R Street exterior), R045 to R052 (exteriors); State A
    magneto-feeder plates R119, R120 and the American Machinist 1913 figures in
    `docs/reference/periodicals/american-machinist/` (rooms not located).

## 7. Findings for the chief architect (no file of others changed)

- **R009 background is the tank platform, not a window wall** (medium-high; section 3). The
  dossier entry `matched_cameras_slice2.md` §2 R009 reads "window wall with high multi-pane sash";
  the plate and caption support tanks on end behind two pipe rails. Both readings are stated here
  for the record; the dossier is not edited.
- **R012 station**: dossier "on the radiator platform, Z 12-13"; my reading "north of the
  platform, about deck height" (low). Open until a solve.
- **Scorer counting**: files in `world/cameras/slice2/` and ids without the `R` prefix are not
  counted; moving solved files up and giving P165/P168 R ids is the chief architect's step.

## 8. Not done, uncertain

- No camera was solved or rendered; every "expected" confidence is a judgement from the features
  seen, not a residual.
- R018, R010, R014, P167 were not re-opened in this pass.
- The friction drive at the starter (R016) was not checked against the built room.
- The Feb 1914 ground plan was not re-read for the tank platform (R007, C4).
