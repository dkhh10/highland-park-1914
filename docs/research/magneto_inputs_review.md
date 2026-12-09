# Magneto line inputs: re-examination after QA review 02

Author: historian agent (Opus), 2026-12-09. Answers the doubts raised in
`docs/qa/review-02-magneto-inputs.md` (F1-F9) about the inputs in
`docs/research/magneto_estimates.md`, item by item. Each item states the evidence first, then
the conclusion and confidence, then the change or non-change. Revised tables:
`sim/params/magneto_A.json`, `sim/params/magneto_B.json`; layout updates in
`sim/params/chassis_B.json` (item 8). Arithmetic: a script reproduces the committed element
tables exactly (State A ops sum 604.8 s, 14-station sum 503.9 s, 18-station sum 510.6 s, same
groupings) before any change is applied; every revised number below comes from that script with
the stated change switched on.

## 0. Rules followed (guardrails 1 to 3)

- No input below was chosen, adjusted or checked against an output of this line. I did not open
  `scorer/targets.json`, the round score tables, `docs/research/kpi_evidence_*.md` or
  `eval_private/`, and did not run the scorer or the simulation. While reading S001 pp.112-115
  on the page images (to check what S001 says about inspection), the output sentences on those
  pages were in view; none of them is used here. The review file I was asked to read quotes
  output figures; none of them is used either.
- Evidence and reasoning were written for each item before its value was computed. Where the
  evidence is inconclusive the value stays.
- All changes apply to both states alike unless the evidence is state-specific (item 3 only).

## 1. Lock-wiring of the magnet fastenings (ops 25-26)

### Evidence
Searched by a research agent (web, 23 requests) and spot-checked by me on two page images.
All Ford sources below are US public domain.
1. **Ford "Price List of Parts", 1909 and September 1912 (S151): wire listed.** Sept 1912,
   printed "Page twenty-five", Magneto section (page image checked by me): "3258 ... Magnet clamp
   screw wire ... 48½" long" and "3259 ... Magnet clamp screw wire ... 30" long", one of each per
   car. The 1909 list (archive.org `ford-price-list-model-t-1909`, PDF p.10) has the same two
   numbers at 44 in and 30 in. The wire is named for the brass **clamp screws**, not for the
   steel magnet bolts (3254).
2. **The same lists from January 1913 to February 1915 (S151): no wire.** January 1913
   (printed p.21 ff.), October 1913 (p.23), April 1914 (pp.22-23; page image checked by me: the
   Magneto section runs 3250B-3271 with no 3258 or 3259) and February 1915 (pp.23, 25). These
   lists carry a year column and still list 1909-10 service parts, so the wire was dropped even
   for older cars. A new "3277B Magnet clamp ... 1913-14" appears at the same time.
3. **Repair texts of 1914-15 mention no wire.** Ford Manual 1914 (S152), Answer 84: the old
   magnets come out by removing "the cap screw and bronze screw which holds each in place";
   Pagé 1915 and 1917 (S131) pp.257-258 use the same words and ask that "all magnet retaining
   screws and bolts are tight". Pagé's only "Lock Wire" label (1917 edition, Fig.28) is on the
   transmission driving-plate screw, not on the magnets.
4. **Against:** the earlier inference rested on drilled bolt heads on reproduction bolts
   (S134, "drilled head 1909-1921"). A drilled head shows the part could be wired, not that it
   was in 1913-14. The lists are not a complete record of wire: none is listed for the
   driving-plate screws that Pagé shows wired.

### Conclusion
**Drop ops 25-26 in both states.** Ford stopped listing magnet wire between the September 1912
and January 1913 lists, together with a new clamp design, which dates the change before the line
started (April 1913). Confidence: **medium** (dated documentary evidence of a change, but from
absence in parts lists). `magneto.A.bom.lock_wire` becomes 0 (estimate, S151, medium).

### Change
Ops 25-26 removed from State A and from the State B content; lock wire removed from parts_in.


## 2. Clamp-height gauge (op 27) and final inspection (op 28)

### Evidence
1. **The only source for a clamp-height gauge places it downstream.** S130 (Ford Service, 1925)
   pars.316-317: the clamp faces are gauged for height after the transmission is assembled on
   the flywheel. In 1913 and early 1914 the transmission was not built on this line
   (`magneto_estimates.md` sec.1.1; Pagé 1915, S131 pp.266-267, describes the transmission
   built onto the finished flywheel as a separate job).
2. **S001 puts a coil gauging step on the motor line, May 1914.** S001 p.124 (leaf 147), read on
   the page image: "64. Wire coil and put in oil tube and clamp and gauge coil", 1 man, 38 s.
   The coil-to-magnet clearance, which is what the 1925 clamp gauge protects, was therefore
   gauged where the coil met the flywheel, at motor assembly.
3. **S001 finds magnet height faults at the motor test.** S001 p.133 (leaf 156), "List of
   possible imperfections for which every Ford motor is tested" (page image): "Magnets striking
   spool." A fault of this kind was caught at the block test, after motor assembly. This does not
   prove there was no check on the magneto line, but it shows the check that existed was
   downstream.
4. **S001 says nothing about inspection on the magneto line.** Pages 109-115 (leaves 132-138,
   read on the page images) describe the 1913 and 1914 magneto lines with crews of 29, 18 and 14
   men and name no inspector. On the same pages S001 names inspectors where they exist: the
   piston-and-rod bench, "7 men, 6 assemblers and 1 inspector" (p.109, leaf 132); and the motor
   list has its own "69. Inspect motor and blow out valve doors" (p.124, leaf 147). The p.110
   phrase "close in front of the inspector" belongs to the piston-and-rod text, not to the
   magneto line.
5. The reconstruction itself marked op 27 "Doc. (service, after transmission) / station Inf."
   and op 28 "Inf." (`magneto_estimates.md` sec.2).

### Conclusion
- **Op 27 (gauge clamp height, tap high clamps, retighten): drop from the magneto line in both
  states.** Every source that describes this check puts it after the transmission is on the
  flywheel or at the motor line; none puts it on this line. Confidence: medium-low (argument from
  where the step is documented; no 1913-14 source lists the magneto line's operations).
- **Op 28 (final visual and hand check): keep, unchanged.** The only new evidence is S001's
  silence (no inspector counted among the magneto men, while one is counted on the piston line).
  An argument from silence about a short visual check is inconclusive, so the value stays.
  Confidence: low (as before).

### Change
Op 27 removed from both states. Consequences for the 29-operation count of State A are in
section 9.

## 3. Flywheel rotations on the 1914 chain line; men on both sides

### What the photographs show (visible)
Images read: S001 p.19 (IA leaf 39 in the intern's numbering, leaf 40 in ours), p.109 (leaf 132)
and p.110 (leaf 133) from the intern's 300-ppi renders in
`docs/reference/intern_2026-12-08/raw/zip1/FordMethods_requested_pages/`, cropped and brightened
(gamma 0.45) on my machine; NARA R001 as described in the photo index. S001 p.111 (leaf 134)
says of the line height "three illustrations given herewith", i.e. the three p.109-110 photos
show the 35-in line of 1914.

| Photo | Date | Line | Side(s) with men | Other |
|---|---|---|---|---|
| R001 NARA 1633486 | 1913 | low pipe line | far side only; parts troughs on the near side | wheels touching on the rails |
| S001 p.19, "Assembling the Flywheel Magneto. A Characteristic Example of Team Work" | undated; low pipe line, men stooping, so 1913 | low pipe line | far side only; troughs of parts on the near side under the rail; wheels face up, touching | sawtooth glazed roof overhead |
| S001 p.109, "West End of Flywheel-Magneto Assembling Line" | 1914 (35-in line) | west end, old pipe stand | **one man on each side of the line facing each other across the work**, hands at the work; more men behind on both sides | a flywheel standing on edge at right; a tall vertical object on the work at the centre |
| S001 p.110 upper, "Middle of ..." | 1914 | gray-iron line | **far side**: a row of about 6 men in light aprons facing the camera, two of them bent over the work holding vertical tools with box-shaped heads; **near side**: two dark-clad men with their backs to the camera, the nearer one bent towards the line with a small tool raised in his right hand | work surface and wheel spacing not resolvable |
| S001 p.110 lower, "Eastern End ..." | 1914 | east end, drive | men in the aisle at left; one man at the line end | one light flywheel-like object on the line; racks of light round parts at right; flat beamed ceiling and round columns |

### What is inference
- **Both sides were worked in 1914.** Two independent 1914 views show men on both sides at the
  work; both 1913 views show one working side and the parts on the other. Reading: from
  March 1914 the line was worked from both sides. Not excluded: the near-side figures in the
  "Middle" view could be stock men, a foreman or an inspector. Confidence: **low-medium**. S001's
  text says nothing about sides (searched pp.107-115 on the images).
- **Whether a flywheel could be turned on the chain: not visible and not described.** S001 says
  only "the bottom line of the driving chain" (p.110 caption). The review's physical argument
  (a wheel held by a chain lug cannot be turned) holds only for a lug that grips the wheel; a
  pusher dog behind the rim, or a pin in the hub bore, would both let a wheel be turned about its
  own axis. The carrier design is unknown, so this argument decides nothing either way.

### Method for the 1914 content (written before computing)
1. A man works from one side and reaches the half of the wheel facing him (8 of the 16
   positions) without the wheel being turned.
2. Work on the far half still costs the re-presentation element used on the 1913 line
   (0.99 s per quarter, "rotate flywheel 90 deg", or an equivalent reach over the hub), because it
   is not known whether a wheel could be turned on the chain. So the change saves only what
   standing on the right side saves; it does not assume rotation was impossible or free.
3. Each reconstructed operation is assigned to a half: ops 02-03, 07-08, 11, 13-14, 17-18, 21,
   23, 25 are on half 1; ops 04-05, 09-10, 12, 15-16, 19-20, 22, 24, 26 on half 2; ops 06, 27, 28
   cover all 16 positions and keep 2 of their 4 re-presentations; ops 01 and 29 have none.
4. Each station's man stands on the side that minimises his re-presentations (the sides of
   successive men are free; nothing in the photos fixes them). Station time = operation content
   + re-presentations for the far half + one tool pick-up per tool kind + return walk (as before).
5. Stations are regrouped with the same rule as D007 (a): contiguous groups of the operations
   that minimise the largest station. One man per station, 14 and 18 stations, as before.
6. State A is unchanged by this item (one side worked; rotations kept).

### What the July 1914 Engineering Magazine photos would settle
S106 is the original printing of S001's text and plates; the magneto pages are in the July 1914
issue (HathiTrust `mdp.39015011400986`, seq 581-583, not held). They are the same three photos,
but printed from the original halftones and so probably sharper than the 150-ppi Google scan of
the book. They could settle: (a) whether the near-side men in the "Middle" view have their hands
on flywheels (both sides worked) or are stock or supervisory men; (b) the carrier: lugs, dogs or
pins on the chain, hence whether a wheel could be turned, and the pitch; (c) the run-down tools
(geared drivers or braces, F8); (d) men per side and their spacing. They would not show the
operation list.

### Conclusion and change
Both-sides working is supported at low-medium confidence; the 1914 station content is
re-derived by the method above (section 9 has the numbers). The alternative (one side, as in the
committed tables) is kept in the notes as the sensitivity case. `magneto.B.workers.side_of_line`
changes from "possibly_both_sides" to "both_sides" (kind estimate, confidence low-medium is not
a schema value, so `low` is kept with the reasoning in the notes).

## 4. Element method: MTM-1 values and simultaneous motions

### Card used
S149: the MTM-1 Application Data card (MTMA 101) as reproduced in USDA Marketing Research Report
1143 (1986), read on the page images, with its supplementary crank table, body-motion table and
Table X (simultaneous motions). Cross-checked against S150 (KSU course tables). The two agree on
every value checked.

### Unit values: result of the check
All values in `magneto_estimates.md` sec.3.1 match the card (R4A 6.1, R4B 6.4, R8B 10.1,
R12B 12.9, R16B 15.8, R20C 19.8, G1A 2.0, G2 5.6, G4C 12.9, G5 0, M2A 3.6, M6B 8.9, M8B 10.6,
M8C 11.8, M12B 13.4, M12C 15.2, M16B 15.8, M16C 18.7, M20B 18.2, M24B 20.6, P1S 5.6, P1SS 9.1,
P1NS 10.4, P2SS 19.7, P2NS 21.0, RL1 2.0, T90S 5.4, T180S 9.4, APB 16.2, EF 7.3, B 29.0,
AB 31.9, TBC1 18.6; weight rows 7.5 lb x1.06 +2.2, 17.5 lb x1.17 +5.6, 22.5 lb x1.22 +7.4;
crank per revolution 6 in 12.7 and 10 in 14.4, start and stop 5.2; side step case 1 at 12 in
17.0 plus 0.6 per inch, hence 19.4 at 16 in), except:

| Value | Table | Card (S149, S150) | Effect | Real error? |
|---|---|---|---|---|
| M4C | 7.3 | **8.0** | +0.7 TMU per magnet | yes, value used in the arithmetic |
| M6C | 9.5 | **10.3** | +0.8 TMU per support and per wire pass | yes, value used |
| Unload, 47 lb in two hands (23.5 lb per hand) | text says 22.5-lb row | 27.5-lb row (x1.28 +9.1) | none | **no**: the listed total 138.9 TMU reproduces only with the 27.5-lb row; the slip is in the composition text, not in the value |

### Simultaneous motions
The committed composites fetch every part with one hand, one after another. Table X of the card
rates the following pairs EASY (both hands at once, longest time counts): Reach C with Reach B;
Reach C with Reach C within normal vision; Grasp G4 with G1A; Move B with Move C; Grasp G2 with
Move C and with P1SS (easy to handle); Reach A with Reach A; Move A with Move A and with Move C.
It rates G4 with G4, G2 with P1NS, and any pair with P2 positions DIFFICULT (add both times).
Applying only the EASY pairs:

| Composite | Overlap allowed by Table X | Saving per unit |
|---|---|---|
| magnet_set | the bolt fetch (one part from the bin, 23.3 TMU) by the left hand while the right hand reaches, grasps, moves and positions the magnet (47.6 TMU) | 23.3 TMU per magnet |
| clamp_screw | the screw fetch while the other hand fetches and moves the clamp, except the second G4 (G4 with G4 is difficult) | 20.1 TMU per position |
| support | the reach, grasp and lift of the magnet end (R4B, G1A, M2A) while the other hand fetches and moves the spool; one release | 14.0 TMU per spool |
| align_check (polarity) | two magnets pushed at a time, one per hand (R4A and M2A pairs) | 8 x 13.3 TMU per flywheel |

Not changed: fetching two handfuls at once (G4 with G4 difficult); positioning (P2SS) of
anything while the other hand positions; the run-downs (both hands on the brace or driver);
lock-wiring and gauging (two-handed already).

Separate tightening pass for the brass screws (review F4, second point): **kept**. S001's May
1914 motor list shows that Ford split "put in / drive" and "tighten" into separate operations on
its progressive lines: op 61 "... drive 15 bolts" followed by op 62 "Tighten 15 cylinder-head
bolts"; op 77 "Put in transmission cover-to-pan bolts and put on nuts" followed by op 78
"Tighten transmission cover-to-pan bolts" (pp.124, 126, leaves 147, 149, page images). A
separate tightening operation is the documented practice of the same plant in the same month.

### Conclusion and change
Correct M4C and M6C (real value errors) and apply the EASY simultaneous pairs (a real method
error under MTM-1's own rules), in both states alike. Confidence: high for the unit values;
medium-low for the simultaneous credit (the actual 1913-14 hand method is not recorded; the
nearest 1913 worker in the S001 p.19 photo works with both hands at the flywheel, which is
consistent with it). Composite values after the change: magnet_set 151.1 TMU (was 173.7),
clamp_screw 113.9 (133.9), support 55.3 (68.5), align_check 121.0 (227.4); run-down, tighten,
load, unload and inspection composites unchanged.

## 5. Flywheel outside diameter and magnet-circle diameter

### Evidence
Searched (research agent): Pagé 1915 and 1917 full texts (S131), the 1914 Ford Manual (S152),
the parts price lists of 1909, January and October 1913, April 1914 and February 1915 (S151;
the only flywheel dimension is the cap screw, "7/16 x 1 ..."), the Cyclopedia of Automobile
Engineering vol.3 (American Technical Society, 1909-16, archive.org `cyclopediaofauto03unse`
pp.90-91: sixteen magnets "bolted directly to the flywheel", no dimension), and two web
searches. The only diameter found was a forum post about about 14 in across starter ring-gear
teeth on a later flywheel: a different part and a copyrighted page that was not read, so not
used.

### Conclusion and change
**Not found.** `magneto.A.flywheel.diameter` stays 16 in (estimate, low, from the partial
T-701 drawing S135); a note records the search. No magnet-circle parameter added. Best leads:
Ford Service 1925 (S130, full PDF on the Cimorelli library, not searched for this), Dyke's
Encyclopedia, Good 1922 (S132), a measured surviving 3269C flywheel ("Used on cars over 20500",
1911-14), or the Benson Ford Research Center drawing file. The 1914 work pitch
(`magneto.B.work.pitch`, 18 in) still depends on this estimate.


## 6. Cross-check: S001's own timed fastening operations (motor assembly, May 1914)

S001 pp.118-127 (leaves 141-150), list "each followed by the time of performing the operation"
(p.116), read on the page images. Reading of the columns: "Number of Men" works on one motor
and "Time, Sec." is the elapsed time per motor for that crew. Evidence: op 27 is listed as
"1 ... 160 or 2 ... 98" (p.119), i.e. more men, less time per motor. Man-seconds = men x time.
Fastener counts come from the operation wording; where the wording gives no count the
operation is left out. These are shop times (they include whatever allowance and pace the men
worked at), the element times are MTM normal times without allowance.

| Op | Wording (abridged, exact words in quotes) | Men x s | Fastener actions | Man-s per action (upper bound: all other content counted as fastening) |
|---|---|---|---|---|
| 62 | "Tighten 15 cylinder-head bolts and put in 4 bogus plugs" | 1 x 45 | 15 tightened + 4 plugs | 2.4 |
| 61 | "Clean cylinder and put on head and gasket and drive 15 bolts" | 2 x 48 | 15 started and run down (+ clean, head, gasket) | 6.4 |
| 60 | "Drive studs by machine-6 studs" | 1 x 45 | 6 (machine) | 7.5 |
| 80 | "Assemble exhaust and intake pipe clamps and 6 screws in transmission-cover door" | 1 x 55 | 6 screws (+ clamps) | 9.2 |
| 24 | "Tighten nuts on front bearing and put 2 nuts on center bearing" | 1 x 25 | 2 tightened + 2 started | 6.3 |
| 25 | "Tighten center-bearing bolt nuts" | 1 x 24 | 2 (6 bearing bolts for 3 bearings, op 32) | 12.0 |
| 23 | "Assemble rear cap and bolts and put on 2 nuts" | 1 x 25 | 2 bolts and nuts (+ cap) | 12.5 |
| 55 | "Pull No. 1 and No. 4 rods to crank pin and put on nuts and cotter pins" | 1 x 60 | 4 nuts + 4 cotters (2 bolts per rod, assumed) | 7.5 per nut and cotter |
| 57 | "Assemble nuts and cotter pins to No. 2 and No. 3 rods and take motor off bench" | 1 x 75 | 4 nuts + 4 cotters (+ handling) | 9.4 per nut and cotter |
| 20 | "Assemble valve-spring seat pins" (not threaded) | 1 x 45 | 8 pins | 5.6 |
| 32, 33 | bearing bolts with fitting ("Put in 6 bearing bolts, tighten nuts ..."; "Tighten front bearing nuts and one center bearing nut") | 1 x 115; 1 x 105 | 8; 3 | 14.4; 35 (bearing fitting dominates; not a fastening benchmark) |

Element times (revised, MTM normal, per fastener) for comparison: tighten 1.73 s; start one
bolt or screw from the bin (fetch, position, two finger turns, release) 3.1 s, or 2.3 s when the
fetch is overlapped; run-down 2.57 s (geared driver, 1914) or 6.13 s (brace, 1913); a complete
brass-screw position (clamp and screw placed and started, run down, tightened) 8.4 s in 1914 and
12.0 s in 1913.

Reading: the plant's fastest comparable figure, tightening head bolts (2.4 s per action including
the plugs), is about 1.4 times the MTM tightening element; starting and running down with a driver
(about 5 s) sits under the op 61 upper bound (6.4 man-s per bolt including the head and gasket);
a complete screw position in 1914 (8.4 s) compares with op 80 (at most 9.2 s per screw
including the clamps). Same-plant, same-month shop times are of the same order as the element
times or slower. **This supports the per-fastener element times and argues against shortening
them further.** It does not test the part-handling overlap of item 4 (no motor operation isolates
part handling). No value is changed because of this item.

## 7. Quote check: S001 p.285 (leaf 308)

Read on the page image (rendered at 250 dpi). Exact wording, lower-left column under the photo
"Transmission and Magneto Assembling Line":

> "The magneto and transmission are assembled on a line located at a considerable distance
> south of the two motor-assembling lines."

The quote in `magneto_B.json` (`magneto.B.location.relative`) is exact; the OCR reading used in
`architecture.md` §6 conflict 9 is correct, so the conflict stands as written. Context on the
same page: the sentence describes the combined "Transmission and Magneto Assembling Line" (its
caption gives an assembly weight of 98 lb), which feeds "either one of the two motor-assembling
lines, according to bell signals", by an inclined chain elevator and two gravity chutes. The
page is in the conveyor chapter, which dates other installations to 1914 (`magneto_estimates.md`
sec.1.1). Two observations for that conflict, not resolutions: (a) the sentence is about the
later combined line, so reading (a) of conflict 9 (a rearranged layout after April 1914) fits
the wording; (b) the 1914 magneto photos (p.110) show a flat beamed ceiling and round columns,
while the 1913 low-line photo (p.19) shows a sawtooth glazed roof. Different roofs over the 1913
and 1914 views would fit a move of the line, but p.109 says the 1914 line's west end still has
"the old pipe construction", which fits rebuilding in place; the photos may simply show
different bays. Not resolved.

## 8. Chassis line layout (`chassis_B.json`)

Checked myself on `docs/reference/architecture/EM1914-08_p672_chassis_assembly_plan.jpg`
(S106 v.47, August 1914, p.672; crops rotated and enlarged 4x). Dimension strings read:
across the lines at the south end, from the east wall line, "5'", "12'8"", "11'2"", "20'2"" (to
the west column row); in a parallel chain "25'1"" (wall to middle column row) and "25'"
(middle to west row); "20'" between column centres along the lines; along the lines "327'" and
"32'6"". The arrowheads of the first chain stop at the middle of each drawn line, so the line
spacings read centre to centre. Two checks: (a) the first chain sums to 49'0", the second to
50'1" (13 in apart; possibly 20'2" is to a column face); (b) the drawn line positions are only
roughly to scale (I measure 14.1 and 11.9 ft between drawn centres at 3.56 px/ft), so the
dimension strings, not the drawing, carry the values. The 327' runs from the south ends of the
rails to the south edge of the hatched starter section (its extension line lands about 3-4 ft
north of where the 32'6" starts, drafting tolerance), so it excludes the starter section; rails
total about 359.5 ft. The tank platform lies 52-56 ft from the rail ends on p.672, agreeing with
the anchor used in `architecture.md` §3.1 (about 54 ft).

Changes made (all "revised 2026-12-09, see ... item 8"):

| Parameter | Value | Confidence | Change |
|---|---|---|---|
| chassis.B.line.length_plan | 327 ft | medium -> high | source S106 p.672, note on what it covers |
| chassis.B.starting_drive.length | 32.5 ft | low -> high | source S106, reference points stated |
| chassis.B.line_spacing.1_2 | 152 in | low -> medium | source S106; centre-to-centre reading, 13-in chain mismatch noted |
| chassis.B.line_spacing.2_3 | 134 in | low -> medium | same |
| chassis.B.column_grid.along | 20 ft | low -> high | source S106 |
| chassis.B.column_grid.across | 25 ft | low -> high | 25'1" wall to first row, 25' between rows |
| chassis.B.line1.offset_east_wall (new) | 5 ft | medium | sourced, S106 |
| chassis.B.line3.offset_west_column_row (new) | 242 in (20'2") | medium | sourced, S106 |
| chassis.B.lines.plant_position (new) | line 1 centre X 813 ft, lines 2 and 3 at 800 and 789; rails Y 227 to 554, starter to 586.5 (frame HP-1914) | medium | derived from S106 p.20 and p.672 by the `architecture.md` §3.1 method; ground-plan anchor not re-measured by me |

## 9. Resulting values

### State A: keeping S001's 29 operations
S001 p.112 (leaf 135): the line was "placed in work with 29 men, splitting the one-man operations
into 29 operations". After items 1 and 2 the reconstruction has 26 operations, so the count has
to be restored. Rule, written before computing: **keep the committed operation boundaries and
split the longest remaining operations in two by positions, longest first, ties broken in line
order.** This copies the splitting practice S001 describes; the choice of which operation is
split is not evidence. The longest are the eight brace run-downs (26.6 s each, unchanged); the
first three in line order (magnet bolts 1-4, 5-8, 9-12) are split into halves of 2 bolts each,
new ids `magneto.op07a/op07b`, `op08a/op08b`, `op09a/op09b` (the rotation stays with the second
half, each half picks up its own brace). Alternatives for the chief architect: split other
operations instead. Any split of three operations leaves at least five of the eight 26.6-s
run-downs whole, so the longest State A operation does not depend on which rule is chosen.

| Op (State A) | Old s | New s | Item |
|---|---|---|---|
| op02-op05 place magnets (each) | 26.0 | 22.8 | 4 |
| op06 align and polarity | 12.2 | 8.3 | 4 |
| op07, op08, op09 run down bolts (each) | 26.6 | split: a 13.3, b 14.3 | 9 |
| op10, op17-op20 run-downs | 26.6 | 26.6 | - |
| op11, op12 supports (each) | 21.7 | 17.9 | 4 |
| op13-op16 clamps and screws (each) | 20.3 | 17.4 | 4 |
| op21-op24 tighten (each) | 16.9 | 16.9 | - |
| op25, op26 lock-wire | 20.4 each | removed | 1 |
| op27 gauge | 20.3 | removed | 2 |
| op28 inspection | 12.3 | 12.3 | 2 (inconclusive) |
| op01 load, op29 unload | 5.2, 5.0 | 5.2, 5.0 | 4 (unload slip was in the text only) |

Sum of the 29 operations: 510.8 s, was 604.8 s (pushes unchanged). Pre-line bench content
(`magneto.A.prior_bench.work_content_s`): 515.4 s, was 612.6 s (same items; 36 rotations, no
wire, no gauge).

### State B (both sides, 26 operations taken whole)
Station = operations + re-presentations for the far half (side chosen per station) + one tool
pick-up per tool kind + return walk; grouping by the D007 (a) rule (contiguous, minimise the
largest station). Ops 07-09 are taken whole here, as in the committed method, so the State A
split adds no cut points. Side 1 faces positions 1-8, side 2 positions 9-16 (new parameters
`magneto.B.stations.side_14`, `magneto.B_early.stations.side_18`).

14 men (`magneto.B.st01`-`st14`, `grouping_14`):

| Station | Ops | Side | Re-presentations | Tools | s | Range s |
|---|---|---|---|---|---|---|
| 1 | op01, op02 | 1 | 0 | - | 28.4 | 22.7-36.9 |
| 2 | op03 | 1 | 0 | - | 23.2 | 18.5-30.1 |
| 3 | op04 | 2 | 0 | - | 23.2 | 18.5-30.1 |
| 4 | op05 | 2 | 0 | - | 23.2 | 18.5-30.1 |
| 5 | op06, op07, op08 | 1 | 2 | driver | 29.4 | 22.5-46.4 |
| 6 | op09, op10 | 2 | 0 | driver | 23.0 | 17.4-38.2 |
| 7 | op11 | 1 | 0 | - | 17.3 | 13.9-22.5 |
| 8 | op12 | 2 | 0 | - | 17.3 | 13.9-22.5 |
| 9 | op13, op14 | 1 | 0 | - | 34.2 | 27.3-44.4 |
| 10 | op15, op16 | 2 | 0 | - | 34.2 | 27.3-44.4 |
| 11 | op17, op18, op19 | 1 | 1 | driver | 34.3 | 25.9-56.9 |
| 12 | op20, op21 | 1 | 1 | driver, wrench | 28.7 | 22.4-41.4 |
| 13 | op22, op23 | 1 | 2 | wrench | 32.1 | 25.7-41.8 |
| 14 | op24, op28, op29 | 2 | 2 | wrench | 31.6 | 25.3-41.1 |

Sum 380.0 s (was 503.9 s); with the same grouping worked from one side it would be 407.8 s.

18 men (`magneto.B_early.station.s01`-`s18`, `grouping_18`): stations 1-8 as above; then
op13 | op14 | op15 (17.8 s each; sides 1, 1, 2) | op16+op17 (30.2 s, side 1) | op18+op19 (24.0 s,
side 1) | op20+op21 (28.7 s, side 1) | op22 | op23 | op24 (16.3 s each; sides 2, 1, 2) |
op28+op29 (16.7 s, side 1). Sum 386.8 s (was 510.6 s).

How much each item contributes (sums over the 14-man stations, applied cumulatively): MTM
unit-value correction +1.3 s; simultaneous motions -35.8 s; both sides -26.8 s; gauge dropped
-20.4 s; lock-wire dropped -42.3 s.

Ranges: element factors x0.8-1.3, run-downs x0.75-1.7 (motion pattern and thread length, not
pace). The B-side ranges are new; the State A ranges of unchanged operations were left as they
were.

## 10. Scenario and test edits the sim engineer must make (I did not edit them)

1. `sim/scenarios/magneto_A.json`: still 29 stations and one man each, but the op ids change.
   Station k takes the k-th operation in `magneto_A.json` `operations` (sorted by `seq`):
   op01, op02, op03, op04, op05, op06, **op07a, op07b, op08a, op08b, op09a, op09b**, op10,
   op11-op24, op28, op29. That is st07-st12 → the six half-operations, st13 → op10, st14-st27 →
   op11-op24, st28 → op28, st29 → op29. Workers refs (`magneto.opNN.workers`) to match. The ids
   `magneto.op25`, `op26`, `op27` no longer exist.
2. `sim/scenarios/magneto_B.json` and `magneto_B_early.json`: no id or count changes (st01-st14,
   s01-s18 keep their ids; values only). The note in `magneto_B.json` line 8 ("grouping the 29
   reconstructed operations") should read 26. If the scenario places workers by side, use the
   new `side_14` / `side_18` parameters.
3. `sim/test/magneto.test.ts`: `ops29` (op01..op29) must become the new State A list in item 1;
   `groupingCovers` must check the 26 B atoms (op01-op24, op28, op29), not the State A list.
4. Layout parameters are unchanged (`magneto.B.line.length` 60 ft, zones 36 in in sequence).
   Both-sides working with staggered, overlapping zones (about 35 ft, see that parameter's note)
   is not modelled; that is an architecture choice, not a source fact.

## 11. Open questions and conflicts for the chief architect

1. **State A 29-operation rule (item 9).** Any rule that restores 29 operations is a modelling
   choice. Mine leaves the longest operation unchanged; please log it in `decisions.md` or
   replace it.
2. **Both sides (item 3)** rests on two dark 1914 halftones. The July 1914 Engineering Magazine
   (S106, HathiTrust seq 581-583) is the cheapest way to settle sides, carriers, pitch and tools.
3. **Simultaneous motions (item 4)** take about 7 % off content in both states; this is MTM's
   own rule for an experienced operator, but the 1913-14 hand method is not documented. If the
   chief architect prefers the conservative one-hand method, switch it off for both states, not
   for one.
4. **Location conflict (architecture.md §6 item 9)**: the p.285 wording is now image-verified.
   It describes the later combined transmission-and-magneto line, so it does not settle where the
   magneto line stood in April 1914.
5. **Chassis plan chain mismatch (item 8)**: 49'0" vs 50'1" to the same column row. One of the
   two strings is not centre to centre, so the line offsets carry about ±1 ft.
6. **Lock wire before April 1913**: the bench method (`prior_bench`) is treated as wire-free too,
   since the January 1913 list already omits wire. If the pre-line baseline is meant to be 1912
   practice, that would add one lock-wire pass back for the bench only.

## 12. D010 (b): one-sided working restored as the scored baseline (2026-12-09)

Brief: D010 (b) withdraws D009 (d) as the scored baseline. All other D009 changes stay: items 1-2 (no lock wire, no gauge) and item 4 (MTM corrections, simultaneous motions). Method:
- Every re-presentation of the 1913 method is charged: ops 02-05, 07-10, 13-20 one each; ops 11-12 and 21-24 two each; ops 06 and 28 four each.
- Each station also gets one tool pick-up per tool kind (30.3 TMU) and the 1.40 s return walk.
- Ranges: x0.8-1.3 on everything except the run-downs, which take x0.75-1.7.
- Grouping: the D007 (a) rule, contiguous stations that minimise the largest station time.
- Tie rule: keep the committed grouping if it attains the minimum. Otherwise take, among the minimisers, the grouping whose station times sorted from largest down are smallest in order (lexicographic minimax).
  Honest note: I fixed this rule after I had listed the tied groupings, though before any run and with no output in view. It keeps the 14-station ids and contents that D010 and the QA notes refer to, and nothing simulated was compared.
  The other 14-station minimisers have sums of 406.7 to 408.9 s.

Script: `docs/research/d010_scripts/regroup.py` and `apply.py`, which work on exact TMU. On the D009 both-sides case they reproduce 13 of the 14 committed station values. st06 comes out 23.1 s against the committed 23.0 s, and a few ranges differ by 0.1 s. These are rounding differences in the unrecovered D009 script. The both-sides table is kept as committed, not recomputed.

No output figure, score or target was used to size any value here.

### 14 stations (`magneto.B.st01`-`st14`): grouping unchanged

The committed grouping attains the one-sided minimum of the largest station: 36.3 s at st11, with 37 groupings tied.

| St | Ops | Re-presentations | Tools | One side s | Range s | Both sides s (sensitivity) |
|---|---|---|---|---|---|---|
| 1 | op01, op02 | 1 | - | 29.4 | 23.5-38.2 | 28.4 |
| 2 | op03 | 1 | - | 24.1 | 19.3-31.4 | 23.2 |
| 3 | op04 | 1 | - | 24.1 | 19.3-31.4 | 23.2 |
| 4 | op05 | 1 | - | 24.1 | 19.3-31.4 | 23.2 |
| 5 | op06, op07, op08 | 6 | driver | 33.4 | 25.7-51.6 | 29.4 |
| 6 | op09, op10 | 2 | driver | 25.0 | 19.0-40.8 | 23 |
| 7 | op11 | 2 | - | 19.3 | 15.4-25.1 | 17.3 |
| 8 | op12 | 2 | - | 19.3 | 15.4-25.1 | 17.3 |
| 9 | op13, op14 | 2 | - | 36.2 | 28.9-47.0 | 34.2 |
| 10 | op15, op16 | 2 | - | 36.2 | 28.9-47.0 | 34.2 |
| 11 | op17, op18, op19 | 3 | driver | 36.3 | 27.5-59.5 | 34.3 |
| 12 | op20, op21 | 3 | driver, wrench | 30.7 | 24.0-44.0 | 28.7 |
| 13 | op22, op23 | 4 | wrench | 34.1 | 27.3-44.3 | 32.1 |
| 14 | op24, op28, op29 | 6 | wrench | 35.6 | 28.5-46.3 | 31.6 |

Sum **407.8 s** (range 322-563). The D009 both-sides sum was 380.0 s.

### 18 stations (`magneto.B_early.station.s01`-`s18`): regrouped

With one-sided content the D009 grouping gives a largest station of 33.4 s (op06+07+08). The minimum is 31.7 s, so the rule regroups.
Two groupings attain 31.7 s. They differ only at the end: `op24 | op28+op29` against `op24+op28 | op29`. The tie rule picks the first.

| St | Ops | Re-presentations | Tools | One side s | Range s | D009 both sides s (old grouping) |
|---|---|---|---|---|---|---|
| s01 | op01, op02 | 1 | - | 29.4 | 23.5-38.2 | 28.4 |
| s02 | op03 | 1 | - | 24.1 | 19.3-31.4 | 23.2 |
| s03 | op04 | 1 | - | 24.1 | 19.3-31.4 | 23.2 |
| s04 | op05 | 1 | - | 24.1 | 19.3-31.4 | 23.2 |
| s05 | op06, op07 | 5 | driver | 22.1 | 17.1-32.8 | 29.4 |
| s06 | op08, op09 | 2 | driver | 25.0 | 19.0-40.8 | 23 |
| s07 | op10, op11 | 3 | driver | 31.7 | 24.8-45.3 | 17.3 |
| s08 | op12 | 2 | - | 19.3 | 15.4-25.1 | 17.3 |
| s09 | op13 | 1 | - | 18.8 | 15.0-24.4 | 17.8 |
| s10 | op14 | 1 | - | 18.8 | 15.0-24.4 | 17.8 |
| s11 | op15 | 1 | - | 18.8 | 15.0-24.4 | 17.8 |
| s12 | op16, op17 | 2 | driver | 31.2 | 24.4-44.6 | 30.2 |
| s13 | op18, op19 | 2 | driver | 25.0 | 19.0-40.8 | 24 |
| s14 | op20, op21 | 3 | driver, wrench | 30.7 | 24.0-44.0 | 28.7 |
| s15 | op22 | 2 | wrench | 18.3 | 14.6-23.8 | 16.3 |
| s16 | op23 | 2 | wrench | 18.3 | 14.6-23.8 | 16.3 |
| s17 | op24 | 2 | wrench | 18.3 | 14.6-23.8 | 16.3 |
| s18 | op28, op29 | 4 | - | 18.7 | 15.0-24.3 | 16.7 |

Sum **416.7 s** (sum of rounded values; unrounded 416.71, range 329-575). The D009 both-sides sum was 386.8 s.

### Files changed

`sim/params/magneto_B.json`:
- `magneto.B.workers.side_of_line` changes to `one_side`.
- `side_14` and `side_18` are all 1.
- `grouping_18` is the new grouping above. `grouping_14` keeps its value with new notes.
- The values and notes of the st01-st14, op_all and s01-s18 entries, and `work_content_total_s`.
- The notes of `max_effective_men`, the gaps entry on sides, and the `crew.total` notes (leak phrase removed, D010 e).

`sim/params/sensitivity/magneto_B_bothsides.json`:
- This is the complete D009 table with the same ids, a `status` header and the same leak fix.
- It sits in a subfolder because check 7 (b) indexes every `*.json` in `sim/params/` together and rejects duplicate ids. The chief architect accepted this path.
- A scenario loads it instead of `magneto_B.json`, never together with it.
