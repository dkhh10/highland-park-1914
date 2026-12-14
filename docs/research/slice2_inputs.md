# Slice 2 inputs: chassis spacing (State B), State A parts supply, State A location, State A gangs

Author: historian (Opus 5.5), 2026-12-14, branch `hist-slice2-inputs`. Text only: no parameter,
world or decision file was changed. Proposed values are in §5 for the lead.

**Holdout rule kept.** Not opened: `docs/predictions/`, `sim/params/chassis_estimates.json`,
`sim/scenarios/slice2/`, `eval_private/`, `docs/research/kpi_evidence_chassis.md`,
`docs/research/d001_evidence.md`. Pages read for layout that also print chassis output figures
(S001 pp.135-136, 139, 142, 144, leaves 158-159, 162, 165, 167; S142 pp.757-762; S106 v.47 pp.672,
674-675) were read for the passages quoted below only; no such figure is recorded here, and no
dimension, spacing or count below was derived from one. In particular the chassis spacing was
**not** derived from chain speed and output; it comes from the plates only.

**Codes.** T text; P read off a photograph; D dimensioned on a plan; S scaled from a plan;
E estimate. "Verified" = read on the page image in this run. Leaf = scan leaf of the local S001
PDF (`docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`; PDF page = leaf).
Pixel coordinates are in the named image file, origin top left.

Material used (all held in the repository or the main checkout; rights per `docs/sources.md`):

| Id | Item | Resolution used | Rights |
|---|---|---|---|
| S001 | Arnold and Faurote 1915, leaves 152, 158-171 (page images) | 970 x 1452 px per leaf (Google scan; the jp2 set is the same 943 px) | PD, may ship |
| S106 | Engineering Magazine v.47, Aug 1914: p.672 plan (`EM_v47_seq0748.pdf`), p.674 text and R007 halftone (`seq0750`), p.675 halftone = R008 (`EM_v47_seq0751.pdf`) | 1928-1963 px wide (300 dpi) | PD |
| S142 | Colvin, Am. Machinist v.38, 8 May 1913, pp.761-762 (`AM38_leaf888/889.jpg`) | 1882 px | PD |
| S143 | Colvin, Am. Machinist v.39, 11 Sep 1913, pp.442-443 (`AM39_leaf459/460.jpg`; Fig. 11 = R057) | 3764 px page; 2860 px crop | PD, photo may ship |
| S147 | Ford Factory Facts c.1915-16, pp.22-25 (local spreads) | 1693 px spread | PD; **post-B** |
| S303 | LoC print 755 = R017 | 1536 x 1236 px | PD-ship |
| S304 | NARA print 917 = R023 | 1824 x 1456 px | PD-ship |

New finding about the material: **S106 p.675 (EM v.47, Aug 1914) is a 300-dpi copy of R008**,
about twice the linear resolution of the S001 scan, and p.674 holds R007 at the same quality.
The later chassis halftones (R011-R016, S001 pp.143-148) are not among the held EM pages
(the held run is pp.666-676), so they exist here only in the 970-px S001 scan.

---

## 1. Chassis spacing on the moving line, State B (spring 1914)

### 1.1 What the text says about the chain and the attachment

| Date described | Statement | Source | Read |
|---|---|---|---|
| 30 Dec 1913 | two lines worked, "the cars being pushed along by hand" | S001 p.136, leaf 159 | verified |
| 19 Jan 1914 | four lines, one chain-driven; front wheels on the floor, hind wheels "carried in 3-wheeled cradles" | S001 p.137, leaf 160; same text S106 p.674 | verified (S106 p.674) |
| 27 Feb 1914 | first high line: "The chassis slid on its axles as pulled by the chain" | S001 p.138, leaf 161; same text S106 p.674 | verified (S106 p.674) |
| Feb 1914 (R008 caption) | "The chain is in place, but not stretched." | S001 p.138; S106 p.675 caption | verified (S106) |
| c. June 1914 | operations performed "while the work passes slowly across the station occupied by each assembler or assembling gang" | S001 p.140, leaf 163 | OCR |
| c.1915-16 | "from the point where the chain conveyor engages the frame and axles" | S147 p.22 | verified (spread image) |

**Not found:** dogs, hooks, pushers, pitch of the chain, whether spacing was fixed or set by
the men. Searched: S001 leaves 152-181 (OCR, words chain, dog, hook, attach, spac, push, apart,
distance, interval), S001 whole book (dog, pusher, lug), S147 pp.22-25 (page images), S106 v.47
pp.666-676 (text layer). The only statements are "pulled by the chain" (1914) and the chain
"engages the frame and axles" (c.1916).

### 1.2 Measurements on the plates

Method A (wheel size as depth): for wheels of equal diameter, the vertical extent of the tyre in
the image is inversely proportional to depth. Hub positions are back-projected with a pinhole
(focal length from the estimated horizontal field of view; image centre at frame centre) and
distances between hubs are compared. Only ratios are used; the 100-in wheelbase (S001 p.20,
leaf 41, verified by the dossier) gives the scale. Method B (cross-ratio): four hubs on one
straight line, two of the gaps known (100 in each); the cross-ratio of the image positions
gives the unknown gap without any camera model. Wheel diameter (30 in, estimate) is used only in
R012, where no wheelbase is visible; that result is marked accordingly.

| Plate (date) | Stage | Pair measured | Readings (px) | Scale reference | Ratio measured | Result | Error range and cause | Touch / gap |
|---|---|---|---|---|---|---|---|---|
| **R017** LoC 755 (Feb-June 1914), same negative as S001 leaf 171 upper | off the chain, on the roller frames of the starter section, own wheels | near-side hubs: chassis 1 rear A, front B; chassis 2 rear C, front D (chassis identified by tank behind the dash: tank 1 x 430-620 left of dash 1 x 640-830; tank 2 x 1060-1200 left of dash 2 x 1214-1273) | A (350, 935) tyre height 352; B (979, 786) 210; C (1163, 748) 170; D (1371, 711) 122 | 100-in wheelbase (A-B and C-D) | Method A: BC/CD = 0.49, BC/AB = 0.59; plan directions of AB, BC, CD agree (43-44 deg to the optical axis) and hub heights of B, C, D agree within 5 %, A sits lower (chassis 1 is coming off the rails). Method B: BC = 56 in | axle gap (front axle of the trailing chassis to rear axle of the leading one) **49-59 in**; pitch **149-159 in = 12.4-13.3 ft**, central 12.9 ft | +-3 px on a tyre height moves BC by +-6 in; A off-line adds a few inches; focal length hardly matters (both segments at the same angle) | tyre to tyre about 19-29 in (axle gap minus one 30-in wheel, E); frames nearly meet; no gap a man could stand in |
| **R012** S001 leaf 169 upper, p.146 (spring 1914) | radiator station, s about 270-280: wheels just on, axles still on the rails | near rear wheel of the leading chassis, near front wheel of the following chassis (radiator core of the following chassis stands over the farther wheel) | leaf 169 image: near hub (747, 510) tyre height 133; far hub (667, 478) tyre height 103 | tyre diameter 30 in (estimate, G11) and HFOV 55 deg (estimate) | depth ratio 1.29 +- 0.06 | axle gap **about 43 in (33-55)**; pitch about **143 in = 11.9 ft (11.1-12.9)** | 970-px scan: +-3 px on 100-130 px tyres; HFOV 50-60 deg moves the gap +-5 in; wheel diameter is itself an estimate | the two wheels of different chassis stand almost tyre to tyre in the image; no man-sized gap |
| **R011** S001 leaf 166, p.143 (spring 1914) | north of the tank platform, frame on axles, tank on, no motor: on the chain | gasoline tanks of three successive chassis on one line (one tank per chassis) | tank centres x = 831, 939, 1014 (leaf 166 image); vanishing point of the line direction x = 1325 +- 5 from a fit of seven column capitals (x = 675, 885, 992, 1060, 1102, 1135, 1162; residuals <= 7 px) | none usable (see cause) | inverse distances to the vanishing point step by 0.000567 and 0.000624 per tank: the two intervals agree within 10 % | **equal spacing on the chain is supported; no absolute value** | 943-px scan; the tank line and the column row lie at different lateral offsets and heights, and the camera is tilted 35-40 deg, so the column bay cannot be transferred to the tank line without a full camera solve | men stand beside the lines, never between successive chassis |
| R013 S001 leaf 169 lower | wheels being applied | none | left line: racks of wheels, not chassis; right line: tanks of successive chassis visible but not separable at this resolution | - | - | not measured | resolution | - |
| leaf 165 "Placing Axles", leaf 168 "After Taking the Dash" | line start; after the dash | none | frames visible in a row but edges not resolvable | - | - | not measured | resolution | men beside the lines |
| leaf 167, R014, R016 | motor drop; pit; motor start | none | one chassis each (R016: a second chassis partly hidden behind men and a column) | - | - | not measured | only one chassis | - |
| R007, R008 (Feb 1914) | empty line | none | no chassis | - | - | - | - | - |
| R023 NARA 917 | John R street track, own power, outside: **not the chain** | not measured | queue of three chassis nose to tail behind the chute posts; which wheel belongs to which chassis is ambiguous | - | - | not measured | occlusion | small gaps, nose to tail |
| R086 S147 p.24 (c.1915-16) | post-B line | not used | - | - | - | - | later state | - |

Rail stands (for the scale question). On the S106 p.675 copy of R008 the feet of five
successive stands of the near line lie at x = 800, 1170, 1315, 1390, 1445 (y 2080, 1585, 1382,
1278, 1212). A single projective sequence x = 1647 - 1092/(k + 1.29) fits all five within 5 px,
so **the stands are equally spaced**. Their absolute spacing was **not established**: the rail-top
line above each stand could not be read consistently, and the result moves with the assumed lens.
Rough reading 5.5-8 ft (low); the dossier's estimate of about 8 ft (6-10) is not contradicted.

Lumps on the rail tops in R008 (S106 p.675, e.g. at (1195, 1207), (1306, 1155), (1360, 1105),
(1410, 1077)): regularly placed, on the strip beyond the near line; nature unknown (blocks
lying on the rails, or chain attachments). Not used.

### 1.3 Reading and recommendation

- The two plates that can be measured agree within their errors: about **12 ft on the chain
  with wheels on (R012)** and **about 13 ft on the roller frames just after the chain (R017)**.
  They do not disagree; the difference is inside R012's range.
- R011 supports **fixed, regular spacing on the chain** (equal intervals between successive
  tanks). Nothing in the text says men could space the chassis at will; the text says only that
  the chain pulled the chassis (1914) and engaged the frame and axles (c.1916).
- **Before the wheels go on** (frame on axles, s 0 to about 265): no plate is sharp enough to
  measure. No source and no plate suggests the spacing changed when the wheels were applied; the
  chassis slid on its axles throughout (S001 p.138). Recommendation: the same value.
- **Clearance:** with an axle gap of about 4-5 ft and a 30-in wheel (estimate), successive
  chassis stand roughly 1.5-2.5 ft tyre to tyre; frame and radiator overhangs (not sourced,
  gap G11) make the clear gap between frames smaller still. On every plate the men work from the
  sides of the line, never between two chassis. **No gap a man can stand in; chassis do not
  touch** (R017: a visible gap between tyres).

**Recommended value: chassis centre-to-centre on the chain 12.5 ft (150 in), range 11-14 ft,
both stages (frame only and on wheels); confidence low-medium.** Basis: R017 (12.4-13.3 ft, off
the chain) and R012 (11.1-12.9 ft, on the chain), equal spacing from R011. Code P/E.

---

## 2. State A (September 1913): where parts were kept and how they reached each stand

### 2.1 The passages (dated)

| Date described | Passage (quoted exactly) | Source, page, leaf | Read |
|---|---|---|---|
| up to Aug 1913, and the routine of Sept 1913 | "All components needed to make up one chassis had to be brought by hand to each chassis-assembling location." | S001 p.135-136, leaves 158-159 | verified |
| Sept 1913 | "500 being assemblers who were supplied with components by 100 men acting as component carriers." | S001 p.136, leaf 159 | verified |
| Aug 1913 | "250 assemblers, with a stationary assembling location for each chassis, the assemblers being served by 80 component carriers" (staffing only; the same sentence's other figures not used) | S001 p.136, leaf 159 | verified |
| general (1914 text) | stationary assembly means to "hold the assembly in progress stationary and bring the components to the one assembling location" | S001 p.129, leaf 152 | OCR (heading verified) |
| early 1913 | "There are no elaborate assembly stands. A truck goes down the aisle and leaves a front axle assembly. The rear axles, which include the drive shaft, follow suit. Then a frame is placed in position by a third gang" | S142 p.761, AM38 leaf 888 | verified |
| early 1913 | "Everything is delivered in proper sequence to the assembly floor by gangs of truckers." | S142 p.761 | verified |
| early 1913 | "the exhaust pipes and mufflers have been placed on the floor in handy positions. Wheels have appeared, already tired." | S142 p.761 | verified |
| early 1913 | "the body, which has mysteriously appeared, as do all the parts in their turn" | S142 p.761 | verified |
| early 1913 (stock practice, not assembly) | small pieces: "After going to stock, however, they are put up in lots sufficient for 50 automobiles." | S142 p.759 (AM38 leaf 886, not held as an image) | OCR only |
| before 11 Sep 1913 | "As before stated, the various parts are delivered to the assemblers in lots sufficient for 50 cars each, and the delivery is timed so as to avoid undue accumulation of stock around the delivery stands, and to always have material on hand for the assemblers to work with." | S143 p.442, AM39 leaf 459 | verified |
| before 11 Sep 1913 | "The gasoline tanks, which can be seen beside the cars, and also on the truck"; "The dashboard assemblies are brought down on the big truck at the right, one being left beside each assembly stand, and so on with the various parts of the equipment." | S143 p.443, AM39 leaf 460 | verified |
| before 11 Sep 1913 | bodies: "several ready to be mounted are seen in the second pile" | S143 p.443 | verified |

Scope warning on the 50-car lots (correction to the dossier §2 table): in S143 the sentence sits
under the heading "Assembling the Units for Ford Cars" and introduces how "the various parts are
put together in units"; "As before stated" points back to the stock practice of S142 p.759. It
describes delivery to assemblers in general. Whether chassis assemblers received their parts in
50-car lots is **not stated**.

### 2.2 Answers

| Question | Answer | Basis | Confidence |
|---|---|---|---|
| Parts piled at each stand? | **Partly.** Large components were set down beside each stand by a truck moving down the aisle: front axle, rear axle, frame (early 1913), dash assembly "one being left beside each assembly stand, and so on with the various parts of the equipment", tank beside the car (Sept 1913). Mufflers and exhaust pipes on the floor "in handy positions" (early 1913). R057 shows one tank on the floor beside a chassis. | S142 p.761; S143 pp.442-443; R057 (P) | medium-high |
| One stock area per row, or along the walls? | **Not stated.** The only stock places named are "delivery stands" (number and position not given) and a "second pile" of bodies (so at least two body piles; position not given). In R057 a large light object stands at the far right by the window wall (x about 2150-2250 of the 2860-px crop); S143 calls the thing at the right "the big truck". | S143 pp.442-443 | - |
| Delivered stand by stand in sequence? | **Yes, for the large units**: "A truck goes down the aisle and leaves ..."; "Everything is delivered in proper sequence ... by gangs of truckers" (early 1913); dashes from "the big truck", one beside each stand (Sept 1913). | S142, S143 | high (early 1913), medium-high (Sept 1913) |
| How many stock places, where relative to the two rows of 50? | **Not found.** Searched S001 pp.129-136 and 136-140, S142 pp.757-762, S143 pp.442-443. | - | - |
| How far did a carrier walk for one delivery? | **Not found.** The text gives no distance and no origin of the trucks. (Only geometry bounds it: a row is 600 ft long, so a truck serving a whole row passes up to 50 stands; this is arithmetic on the row length, not a source statement.) | - | - |
| How many men carried? | Sept 1913: **100 component carriers** for 500 assemblers. Aug 1913: **80** for 250. Early 1913: "gangs of truckers", count not given. Whether the carriers worked as hand-truck gangs in Sept 1913 is not stated (inference from S142/S143: yes). | S001 p.136; S142 p.761 | high (counts), low (their working method in Sept 1913) |

Dating caveat (C7/C8 as ruled in D103): S142 describes a visit of early 1913; S143's photograph
is undated but before 11 Sep 1913. S001's description is the only one dated to September 1913,
and it says nothing about trucks, piles or stock places beyond "brought by hand".

---

## 3. Where State A stood (dossier C5, gap G1), and the column phase on p.672

### 3.1 What the 1913 material shows

**R057 (S143 Fig. 11, before 11 Sep 1913), read on the 2860-px crop:**
- Square concrete columns with flared ("mushroom") capitals, dark painted lower band, flat
  ceiling with pipes and shafting: a multi-storey reinforced-concrete building (S001 p.23,
  leaf 44: all multi-storey superstructures are reinforced concrete), not the sawtooth shop. (P)
- At the right a continuous exterior window wall: tall steel sash from about sill height nearly
  to the ceiling, over a dark solid dado, with wall piers carrying half-capitals. The sash is
  bright with daylight, so the wall is an exterior wall at this floor. (P)
- An aisle runs along the window wall; the chassis row stands between the aisle and the first
  column row; further chassis (steering wheels) appear beyond that column row. (P)
- The column row recedes as a regular sequence: seven capitals (x = 1040, 1470, 1680, 1790,
  1862, 1920, 1960) fit x = 2221 - 2007/(k + 1.7) within 7 px, so the columns are equally spaced.
  The room is long: the far end lies at least about 12 bays from the camera (if the bays are
  20 ft, at least about 240 ft; the reading is very sensitive near the vanishing point). (P)
- Near frame: its long rails run from lower left toward the far end but not at the vanishing
  point; they point slightly toward the aisle. Chassis may have been set **at an angle** to the
  row rather than strictly lengthwise or crosswise (P, low).
- **C6 (one chassis per column bay) is probably a perspective effect.** Steering wheels of
  successive chassis map to column-row positions 0.94 bay apart, but they stand nearer the camera
  axis than the column row; on parallel lines the image spacing scales with the lateral offset,
  so the true pitch is about 0.94 x 20 ft x (offset of chassis / offset of columns). With the
  chassis at 55-70 % of the column row's offset (not measured) that is 10-13 ft, compatible with
  S001's 12 ft. Not proven; it removes the contradiction rather than confirming either reading.

**R023 (NARA 917, spring 1914) as a cross-check of the John R building's ground floor:** the
ground-storey windows on John R St stand over a solid brick dado about 3-4 ft high, like the
window wall in R057. (P; the John R facade is the only exterior known to face a street at ground
level along the building's full length.)

**Plans.** No held plan is dated 1913. S106 p.20 and S001 leaf 47 are dated 20 Feb 1914 (leaf 47
captioned "As of April, 1914"); S106 p.672 shows c. June 1914 and gives no room ends. On p.672
the column circles continue north of door D (architecture.md §3.1: to at least s about 479), so
the ground floor runs on as one column grid beyond the final-assembly lines.

### 3.2 Options

| Option | For | Against | Weight |
|---|---|---|---|
| **A. John R building, ground floor, two rows of 50 along the building (762 ft long, 75 ft wide), rows running through space that by Feb 1914 was Rear Axle Assembly and/or Receiving** | R057: concrete mushroom columns, exterior window wall at floor level over a dado as on the John R street front (R023); the State B lines (from 7 Oct 1913 on, "lengthened by degrees") are in this building and S001 tells the change as one continuous story on one floor; 762 ft leaves 162 ft beyond two 600-ft rows; one column grid runs past the lines on p.672. If R057 looks north, the window wall on the right is the east (John R St) wall: on the west the ground floor adjoins the machine shop | no source places Rear Axle Assembly or Receiving elsewhere in Sept 1913; the Feb 1914 room is 377 ft | **best reading, low-medium (about 0.5)** |
| B. Rows folded within the 377-ft room (e.g. four rows of 25, or a U) | fits the Feb 1914 room; 75 ft width takes four rows | S001 says plainly "two lines of assembling-floor space, 600 feet long", "50 assembling locations in each 600-foot line", and "The assembling line was long—600 feet—but even at that did not give room enough" (p.136, verified) | low (about 0.1) |
| C. Building A (Woodward building, four storeys, about 867 x 78 ft), ground floor | long enough; reinforced concrete like R057 | no source places chassis assembly there; in Feb 1914 its ground floor is tool room, jig room, electrical, obsolete cars repair; at ground level it adjoins the garage (west) and the machine shop (east), so a daylight window wall like R057's is less likely on that floor | low (about 0.15) |
| D. An upper floor of any multi-storey building | R057's window wall would fit any upper floor | S142: finished cars go by truck through "the door leading to the testing room" and are then run under their own power; with cars driven out at ground level in 1914 an upper floor needs a lift not mentioned anywhere | low (about 0.1) |
| E. Something else (e.g. the Manchester wing, 25 ft wide) | - | too narrow for two rows with an aisle | very low |

Remaining about 0.15: not decidable on held evidence.

**Best reading: Option A, ground floor of the John R building, rows along its length, Row 1 in
the east bay with the truck aisle along the John R St window wall (R057 looking north),
extending beyond the Feb 1914 Final Assembly room. Confidence low-medium.** The 600-ft rows did
not fit inside the room as bounded in Feb 1914; that boundary had not yet been drawn, or was drawn
differently, in Sept 1913 (inference).

### 3.3 Column phase on S106 p.672 (dossier gap G4)

Read on the 300-dpi page (`EM_v47_seq0748.pdf`, image 1928 x 2837 px). The plan is drawn with
the lines vertical, south at the top.

| Item | Pixel y | Note |
|---|---|---|
| South end of the rails (all three lines) and the extension line of the "327'" dimension | 337-343, taken as 338 | D |
| End of the 327-ft run (start of the starter section) | 2067.5 | gives 5.29 px/ft |
| "32'6"" starter dimension | 2067.5 to 2239 | 5.28 px/ft |
| Column circles, both rows (x about 545 and 680), first twelve | 316, 426.5, 535.5, 643, 749.5, 859, 964.5, 1072.5, 1182, 1294.5, 1395 | mean pitch 107.9 px = 20.4 ft at 5.29 px/ft (drawn for the dimensioned 20 ft) |
| Last circles south of the starter | 2036, then 2142.5, 2246, 2350 | |

**Result: a column line lies 4 ft (+-2) south of the south end of the rails; the column lines
then repeat every 20 ft (s = -4, 16, 36, ... ft). Near the north end the last column line before
the starter lies about 6 ft (+-3) south of the end of the 327-ft run (s about 321).** The drawn
pitch is 2 % longer than 20 ft at the plan's own dimension scale, so the phase is best taken
from the nearer end. With s = 0 at Y about 227 (architecture.md §3.1), the column lines lie at
Y about 223, 243, 263, ... (absolute +-15 ft as the anchor; relative to the rails +-2 ft). The
same 1-2 % mismatch was found on the other copy (architecture.md §3.1 step 1: 3.53-3.55 px/ft by
the dimensions, 3.59 by the circles).

Two smaller readings from the same plan, for the builders: (a) at the roller frames each line
splits into two tracks about 4.5 ft apart (scaled; consistent with the 56-in tread); (b) above the
roller frames each line is drawn as a strip about 3.2 ft wide outer to outer (scaled), consistent
with the dossier's rail gauge estimate of about 3 ft.

---

## 4. Gangs in State A

| Date described | Statement | Source | Read |
|---|---|---|---|
| early 1913 | "Then a frame is placed in position by a third gang and the real work of assembling begins. This is divided into several gangs, each doing its allotted work, and no more, and then moving to the next frame or stand. The method is similar to that used in assembling locomotives at the Baldwin and other plants" | S142 p.761, AM38 leaf 888 | verified |
| early 1913 | "Each man or gang does his own part and goes to the next stand to repeat the operation there. Needless to say, they become expert and put on dashboards, fenders or what not, in rapid time." | S142 p.762, AM38 leaf 889 | verified |
| early 1913 | deliveries by "gangs of truckers"; axles left by "a truck", the frame by "a third gang" | S142 p.761 | verified |
| up to Aug 1913 / Aug 1913 | "a stationary assembling location for each chassis"; organisation of the assemblers not described | S001 pp.135-136 | verified |
| Sept 1913 | 500 assemblers, 100 component carriers; nothing on gangs | S001 p.136 | verified |
| Aug 1913, **the moving trial, not State A** | "Six assemblers traveled with the chassis as it was slowly pulled along the floor by the rope and windlass past stationary means of component supply" (trial line "250 feet long"; the OCR reads 350, the page image 250) | S001 p.136, leaf 159 | verified |
| before 11 Sep 1913 | build order and horses; nothing on gangs | S143 pp.442-443 | verified |

Answer: in early 1913 the assemblers worked in **gangs (or single men) with one allotted job
each, moving from stand to stand down the row; the chassis stayed put**; separate truck gangs
brought the large units in sequence. Men were specialised by task ("they become expert"). **Not
found:** gang sizes, the number of gangs, whether the same scheme held in September 1913, and
whether gangs worked one row or both. Searched S001 (whole book, "gang"), S142 pp.757-762,
S143 pp.442-443.

---

## 5. Proposals for the lead (not written into any parameter file)

| Proposed input | Value | Range | Code | Confidence | Basis |
|---|---|---|---|---|---|
| `chassis.B` spacing on the chain, frame-only stage | 12.5 ft (150 in) | 11-14 ft | P/E | low-medium | §1.2-1.3 (no direct measurement at this stage; same as wheels stage) |
| `chassis.B` spacing on the chain, on wheels | 12.5 ft | 11-14 ft | P | low-medium | R012 11.1-12.9 ft; R017 (just off the chain) 12.4-13.3 ft |
| spacing rule | fixed by the chain, not adjustable by the men | - | P/T | medium-low | R011 equal intervals; S001 p.138 "pulled by the chain"; no text on dogs |
| State A parts supply | large units dropped beside each stand by hand-truck gangs moving down the aisle in build order; small parts unknown | - | T | medium | S142, S143 |
| State A carriers | 100 (Sept 1913) | - | T | high | S001 p.136 (already in chassis_A.json per the dossier) |
| State A location | John R building ground floor, rows along the building, beyond the Feb 1914 Final Assembly room | - | P/E | low-medium | §3.2 |
| Column phase | column lines at s = -4 + 20k ft (both rows) | +-2 ft | S | medium | §3.3 |
| State A gangs | job gangs moving stand to stand; sizes unknown | - | T (early 1913) | medium for the scheme, none for sizes | §4 |

## 6. Conflicts and corrections for the lead

- **K1 R017 view direction.** The photo index (R017) and dossier §6 say the camera looks back
  south. In R017 each chassis has its tank on the camera side of its dash, so the noses point away
  from the camera, and the roller deck carrying chassis 2 and 3 extends away from the camera
  beyond chassis 1, which is coming off the rails beside the chain-drive casing. The roller frames
  lie north of the chain run (S106 p.672), so **the camera looks north-ish, in the direction of
  travel, at about 25 deg to the line**. Medium confidence. Matters for the matched-camera solve.
- **K2 Scope of the 50-car lots** (S143 p.442): the dossier's §2 table attaches it to chassis
  assembly; the text attaches it to parts delivery to assemblers in general (§2.1).
- **K3 C6 reconsidered**: R057's apparent one chassis per bay is compatible with 12-ft centres
  once lateral offsets are allowed for (§3.1). Not settled.
- **K4 OCR slip**: S001 p.136 rope-and-windlass trial line is 250 ft on the page image (OCR
  "350"); architecture.md already has 250.

## 7. What held sources cannot settle, and what would

| Question | Source that would settle it (named, not fetched) |
|---|---|
| Chain spacing at the frame-only stage; a sharper value for both stages | Engineering Magazine v.47 Aug-Sep 1914 pages carrying the halftones of S001 leaves 165-171 (held run stops at p.676); HathiTrust S001 `mdp.39015002059551` page images; The Henry Ford, Ford Motor Co. photographic negatives of the chassis lines (prints 755, 917 and neighbours) |
| Chain attachment (dogs, pitch) | Ford Motor Co. plant engineering drawings of the chassis line, Benson Ford Research Center |
| Rail stand spacing | the same drawings; or a camera solve of the S106 p.674/675 halftones with a measured column bay in frame |
| Frame and radiator overhangs (clear gap between chassis) | Ford Manual 1914 (S152) or a 1913-14 parts list with frame length (gap G11) |
| State A building, rows and stock places | Engineering Magazine v.47 May 1914 (the promised upper-floor plans) and v.46 (Oct 1913-Mar 1914); The Henry Ford photograph 84.1.1660 ("Workers installing engines on Model T assembly line, 1913", reference only) |
| State A gang sizes | Ford Motor Co. Engineering Laboratory records / Sorensen papers (Benson Ford Research Center); Nevins 1954 (S015) for a secondary hint |
