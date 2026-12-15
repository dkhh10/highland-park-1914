# Slice 2 build dossier: chassis final assembly, State A (Sept 1913) and State B (April 1914)

Author: historian (Opus 5.5), 2026-12-14, branch `hist-slice2-dossier`. For the environment,
machinery and crowd builders, so that slice 2 can start without guessing. Text only; no
parameter file, world file or decision was changed (proposals are in §8).

**How to read this file.**
- Plant frame `HP-1914` as `world/layout/plant.json`: X east from the Woodward lot line, Y north
  from the Manchester lot line, Z up from the ground floor, feet. "s" = feet north of the south
  end of the State B rails on the c. June 1914 plan (S106 p.672); Y = 227 + s (±15 ft), method
  in `docs/research/architecture.md` §3.1.
- Every number carries a source id and page/plate, or **estimate** with reasoning and a range.
  "Verified" = read on the page image in this run or in a run cited. "OCR" = text layer only.
- Codes: D dimensioned on a plan; S scaled from a plan; T stated in text; P read off a
  photograph; E estimate.
- **Holdout rule.** No chassis-line outcome figure (cars per day or hour, labour time per car,
  intervals between cars, cars in progress) is recorded here, and none was used to infer any
  dimension, count or speed. Several pages and captions read for layout also print such figures
  (S001 pp.131, 136, 139, 142, 144, 151; Colvin pp.761-762; the title of Colvin's Fig. 11);
  they were skipped. Fig. 11 is called "Fig. 11" below because its printed title states a rate.
- Dating matters: S001's chassis chapter describes about **June 1914** (chassis.md §0). Only
  the number of lines, their heights, the 300-ft length and the 8-hour day are dated to April
  1914 itself. Everything else for State B is "c. June 1914, assumed for April 1914".

Sources used (all held in the repo; rights as recorded in `docs/sources.md`):

| Id | What | Rights (ledger) |
|---|---|---|
| S001 | Arnold and Faurote 1915, ch. V pp.129-158 (leaves 152-181); p.20 (leaf 41); p.23-24 (leaves 44-45); fold-out leaf 47 | public domain, may ship |
| S106 | Engineering Magazine v.47: Apr 1914 p.20 ground plan (20 Feb 1914); Aug 1914 p.672 chassis-lines plan | public domain |
| S142 | Colvin, American Machinist v.38, 8 May 1913, pp.761-762 (page images AM38 leaves 888-889) | public domain |
| S143 | Colvin, American Machinist v.39, 11 Sep 1913, pp.442-443, Fig. 11 (page images AM39 leaves 459-460) | public domain, photo may ship |
| S147 | Ford Factory Facts (local copy c.1915-16), pp.22-25 | public domain; **post-B** |
| S004 | NRHP/NHL nomination 1977 (via architecture.md) | federal record |
| S303 | LoC prints 755 (R017) and 197 (R018) | PD-ship (R018 medium confidence) |
| S304 | NARA body-drop print 917 (R023) | PD-ship |

---

## 1. Where

### 1.1 The building: John R building (Factory H), ground floor

| Item | Value | Source / code | Confidence |
|---|---|---|---|
| Building | Four-storey reinforced-concrete building along the west kerb of John R Street, "completed around 1911" | S004 item 7 (architecture.md §0, §1.4); S001 p.23, leaf 44 (multi-storey buildings are reinforced concrete) | high |
| Footprint | X 741-818, Y 5-767 (scaled); S004 gives 75 x 760 ft | S106 p.20, S (plant.json `bldg.johnR`) | medium (±5 ft) |
| Floor of the chassis lines | Ground (street) level: chassis are driven straight out of door D onto John R St; bodies "slide down an incline from the second floor" to them | S001 p.139, leaf 162 (verified this run); p.150, leaf 173 (verified this run) | high |
| Room | FINAL ASSEMBLY, Y 208-585, between REAR AXLE ASSEMBLY (south, Y 55-208) and RECEIVING DEPT (north, Y 585-767); hatched field Y 240-548 crossed by three bars at Y ≈ 278, 380, 434 | S106 p.20 (20 Feb 1914), S; architecture.md §1.3.1 | medium |
| Column grid along the lines | **20 ft** | S106 p.672 dimension "20'", D; drawn circles repeat at 20 ft (architecture.md §2.1) | high |
| Column grid across | **25'1"** east wall line to the middle column row, **25'** to the next row west; three bays across the 75-ft width; rows at X ≈ 793 and ≈ 768 | S106 p.672, D; X from the scaled east wall | high (strings), ±5 ft (X) |
| Y phase of the column rows | **not fixed yet**: read the circle positions against the rail south end on p.672 before placing columns | S106 p.672 | gap (easy) |
| Column form | Light-painted shafts with flared ("mushroom") capitals into a flat ceiling; square or chamfered-square shafts in R016, R017, R087; a dark painted lower band (dado) in R018, R016, R057; a painted sectional number "15" high on a column in R016 | plates S001 leaves 160, 161, 164, 166, 168, 169, 171; S303 R017; P | medium |
| Ceiling | Flat slab soffit between flared capitals; pipes, line shafts, pulleys and pendant lamps hung from it (R017, R016, R018); R017's soffit shows board-formed lines | P | medium |
| Clear height, floor to slab soffit | **12 ft, range 11-14 ft (estimate)** | E: R007 (S001 leaf 160) perspective with the 26¾-in rail as scale: rails converge at image y ≈ 480 (horizon), rail-leg foot y ≈ 765 with rail top 125 px above it gives a lens 5.1 ft up; at the tank-platform posts (floor y ≈ 610) the soffit reads ≈ 12 ft and the column is still below its capital 11.1 ft up at its own depth. R016 (leaf 171 lower) agrees: with the standing man as 5.6 ft the column shows ≥ 11.5 ft below the frame edge. If R007 shows an outer 24½-in line, scale x 0.92 (≈ 11 ft). | low |
| Floor-to-floor, ground storey | **13 ft, range 12-15 ft (estimate)** = soffit + an 8½-10 in slab (the new buildings' roof slab is 8½ in, S001 pp.393-394, leaf 418, OCR; their first storey is 14 ft 4 in floor to floor, S001 p.391) | E | low |
| Capital flare depth | about 2-3 ft below the soffit (estimate from R017, R016 proportions) | E | low |
| Floor | **Concrete** | S001 p.23, leaf 44: "Throughout the factory proper, most of the floors are of concrete" (T, general); S147 p.23 (c.1916): grooved starter wheels "sunk into the concrete floor" (T, post-B); R017 foreground is plain, light, jointless (P) | medium-high |
| Floor finish | dark, oil-stained, mottled along the lines (R008, R057, R018); wet patches and scattered parts at the run-off (R018) | P | medium |
| Exterior wall (John R St, east) | RC piers and spandrels, brick panels, large steel sash with pivoted ventilators that open at an angle (R023, R024, R020); "about 75 per cent of glass, double strength, in steel sash" | S001 p.24, leaf 45 (T, all factory buildings); S004 "75 panes" per sash (OCR, unverified) | medium |
| Bay rhythm of the facade | 20 ft (one wide sash per bay per floor in R024) | S106 p.672 (D, columns); R024 (P) | medium |
| Interior window wall | tall multi-pane steel sash above a dark dado on the window side of the room (R057, R009) | P | low-medium |
| Roof | flat concrete (four storeys above; not seen from the chassis floor) | S001 p.23 (T, general) | n/a for slice 2 interior |
| Lighting | pendant lamps (R018), drop lamps and hoods over the run-off (R016); no text | P | low |
| Upper floors (context) | 2nd floor: BODY ASSEMBLY along John R St (Feb 1914); 3rd and 4th floors: component preparation (S004, citing "a 1914 diagram", secondary); tanks lowered "from Top Floor, Outside" (S001 p.156 caption) | S001 leaf 47; S004; S001 leaf 179 | medium |

### 1.2 Relation to the magneto area already built

- The magneto line is modelled in the one-storey sawtooth shop, south-east block, at Y 151.5,
  X ≈ 503-627 (plant.json, TRANSMISSION ASSEMBLY bay). The John R building's west wall is X 741.
- The FINAL ASSEMBLY room begins at Y 208, so the south end of the State B rails (Y ≈ 227) lies
  ≈ 75 ft north and ≈ 165-200 ft east of the magneto line. Between them stand, on the 20 Feb
  1914 plan: Block Test (X 627-691, Y 62-160), Differential Gears (X 691-728, Y 106-206) and,
  inside the John R building, REAR AXLE ASSEMBLY (X 745-816, Y 55-208). (S106 p.20, S.)
- The shop and the John R building meet along X 741. **Which openings joined them on the ground
  floor is not shown** on any plan held (gap G3). The magneto-area views look away from this
  wall, so slice 2 may add the building without touching slice 1 cameras (check R003/R004 far
  fields before adding geometry east of X 700).
- Engine supply probably comes from that side: motors leave the test blocks in trucks of 5
  (S001 p.131, leaf 154 caption, operation-level part only) and the five "Engine Conveyors" enter
  the room from the **west** (S106 p.672). Block Test on the Feb 1914 plan is in the shop south-west
  of the room (X 627-691, Y 62-160). Linking the two is an inference (low).

### 1.3 Where the lines began and ended (State B, c. June 1914 plan, ±15 ft in Y)

| Feature | s (ft) | Plant X / Y | Source |
|---|---|---|---|
| Rails, south end; chain idler | 0 | Y ≈ 227 | S106 p.672 (S); S001 leaf 160 caption "endless-chain idler at south end" |
| Tank platform (crosswise, over all lines) | ≈ 54 | Y ≈ 281 | S106 p.672; anchored to the TANK CONVEYOR wall entry Y ≈ 276-287 on S106 p.20 |
| Engine conveyors (five tracks across the lines from the west) | ≈ 117-135 | Y ≈ 344-362 | S106 p.672 |
| Dash platform (crosswise) | ≈ 177 | Y ≈ 404 | S106 p.672 |
| Wheel chutes (two, between Lines 1-2 and 2-3) | ≈ 265 | Y ≈ 492 | S106 p.672 |
| Radiator conveyor (from the west) and two radiator platforms | ≈ 270-280 | Y ≈ 497-507 | S106 p.672 |
| End of the "327'" chain run; start of the starter section | 327 | Y ≈ 554 | S106 p.672 (D) |
| Starter section (roller frames over a pit, then the motor-starting drive) | 327-359.5 | Y 554-586.5 | S106 p.672 "32'6"" (D); caption p.140 |
| Drain boxes | ≈ 372 | Y ≈ 599 | S106 p.672 |
| Door D (east wall) | ≈ 389 | X 818, Y ≈ 616 (±20) | S106 p.672 |
| John R street track (two angle-iron rails, 11 and 16 ft out from the wall) | ≈ 133-366 | X ≈ 829-834, Y ≈ 360-593; "233'6"" long | S106 p.672 (D, S); S001 p.139-140 |
| Body chute (on John R St, from the 2nd floor) | ≈ 141-184 | X ≈ 823-842, Y ≈ 368-411 | S106 p.672 (S); S001 p.151 caption |
| Line centres | – | L1 X ≈ 813 (5 ft from the east wall), L2 ≈ 800 (+12'8"), L3 ≈ 789 (+11'2") | S106 p.672 (D offsets) |

April 1914 adjustment: the lines were "only 300 feet long" on 29 April 1914 (S001 p.103, leaf 126,
T). If the starter end stayed where it is, the April rails began at Y ≈ 254 (estimate,
architecture.md §3.1); if the south end stayed, they ended 27 ft short. **Conflict C2.**

The chassis leaves northward on the rails, turns out through door D, and the John R track runs
**south** along the outside of the same wall, under the body chute (S001 p.139: "running
southward from the exit door, under the body-chute and something more than a chassis length to
the south of the chute", verified). The shipping clerk's office lies "between the railway tracks"
east of John R St (p.139); the "Hospital" for faulty motors is "across the street" (p.156).

### 1.4 State A location (September 1913)

S001 does not name the building. Two rows of 600 ft (S001 p.136) do **not** fit the 377-ft FINAL
ASSEMBLY room of Feb 1914; they fit along the 762-ft John R building only if Rear Axle Assembly
and Receiving were elsewhere in 1913 (architecture.md §3, low). The only State A photograph (R057,
Colvin Fig. 11) shows flared capitals, a flat ceiling, a long window wall on one side with a dark
dado below the sash, and a very long hall: a multi-storey concrete building, not the sawtooth
shop. **Working assumption (estimate, low): State A on the ground floor of the John R building,
rows parallel to its length, window wall = east (John R St) wall.** See conflict C5 and gap G1.

---

## 2. State A layout (stationary assembly)

Dated facts:

| Fact | Date | Source |
|---|---|---|
| Two "lines of assembling-floor space", each 600 ft long, 12 ft chassis-to-chassis centres, 50 locations per line | Sept 1913 | S001 p.136, leaf 159 (verified, chassis_A.json) |
| Method: axles laid on the floor, frame with springs assembled to them, then wheels, then the remaining components; every component "brought by hand to each chassis-assembling location" | up to Aug 1913, same routine Sept 1913 | S001 p.135-136, leaves 158-159 |
| 500 assemblers served by 100 component carriers | Sept 1913 | S001 p.136 (inputs; chassis_A.json) |
| "There are no elaborate assembly stands. A truck goes down the aisle and leaves a front axle assembly. The rear axles ... follow suit. Then a frame is placed in position by a third gang" | early 1913 | S142 p.761 (verified this run, AM38 leaf 888) |
| Work "divided into several gangs, each doing its allotted work, and no more, and then moving to the next frame or stand" | early 1913 | S142 p.761 (verified) |
| "Each man or gang does his own part and goes to the next stand to repeat the operation there" | early 1913 | S142 p.762 (verified, AM38 leaf 889) |
| "Everything is delivered in proper sequence to the assembly floor by gangs of truckers"; exhaust pipes and mufflers "placed on the floor in handy positions"; wheels arrive "already tired" | early 1913 | S142 p.761 (verified) |
| Order: springs to axles and frames; motors placed and coupled to the drive shaft; dashboard; steering gear; wheels; hand brakes; felt washers; hubs greased; differential housings greased with a grease gun; gasoline tank; body; footboard and fenders | early 1913 | S142 p.761 (verified) |
| Removal: "A special truck, Fig. 8, is run under the rear wheels, and off they go to the testing room—to be tried out under their own power for the first time" | early 1913 | S142 p.761-762 (verified); Fig. 8 "Truck for Rear Wheels" |
| Parts "delivered to the assemblers in lots sufficient for 50 cars each", delivery timed "to avoid undue accumulation of stock around the delivery stands" | before 11 Sep 1913 | S143 p.442 (verified, AM39 leaf 459) |
| "the assembling horses or stands": "With the high stands in position, the rear-axle assembly is laid over them, the differential casing being supported by the short horse shown. Then the frame is laid on the tall horses, this bringing them at the proper height for connection." | before 11 Sep 1913 | S143 p.442 (verified) |
| Engine, then dashboard, then gasoline tanks ("can be seen beside the cars, and also on the truck"); "The dashboard assemblies are brought down on the big truck at the right, one being left beside each assembly stand"; "The front wheels are placed in position first"; "finally, the body and mud guards"; bodies "ready to be mounted are seen in the second pile" | before 11 Sep 1913 | S143 p.443 (verified, AM39 leaf 460) |
| In Fig. 11 "the motors and dash assembly are in position on the first four. Beyond this only the engine is in place, and still further up ... the cars are in their first stages" | before 11 Sep 1913 | S143 p.442 (verified) |

What the builders should do (each line marked):
- **Rows:** 2 rows x 50 locations, 12 ft centres, 600 ft (T). Rows parallel to the building
  length (E). Placement in the John R building is an estimate (§1.4). Proposal: Row 1 in the east
  bay with the aisle along the window wall, as R057 shows (P, low); Row 2 in the west bay (E).
  Y extent: 600 ft inside Y 5-767, e.g. Y 120-720 (E, ±100 ft; no source).
- **Orientation of each chassis on its stand:** not stated. R057 is ambiguous (the near frame
  runs obliquely to the row). With 12-ft centres and a 100-in wheelbase (S001 p.20, leaf 41:
  "56-inch gauge, 100-inch wheel base", verified this run) a chassis set **lengthwise** leaves
  about 1-2 ft between neighbours, too little for gangs and trucks; set **crosswise** it leaves
  about 7 ft. Estimate: crosswise to the row, medium-low. Conflict C6 (R057 seems to show about
  one chassis per column bay).
- **Stands:** three kinds of wooden horse (S143 p.442, T): high stands under the rear axle, a
  short horse under the differential casing, tall horses under the frame. R057 (P): plain
  trestles with splayed legs and a timber top, some rough blocks; the tall horses bring the frame
  to roughly 30-36 in (estimate from R057 against the 30-in wheels; low). The text "axles laid
  on the floor" (S001) and "laid over high stands" (S143) disagree in detail (conflict C7).
- **Stock around each stand:** dash assembly left beside each stand; gasoline tank lying on the
  floor beside the car (S143 p.443; R057 shows one); mufflers and exhaust pipes on the floor
  (S142); wheels "already tired" brought in; bodies in piles near the line ("second pile",
  S143 p.443). Small parts in lots for 50 cars (S143).
- **Gangs:** gangs move from stand to stand doing one allotted job each (S142, early 1913).
  R057's completeness falls away from the camera (S143 p.442), so a gang sequence runs in one
  direction down the row (inference). Gang sizes and counts: not given (gap G5).
- **Aisle traffic:** hand trucks go down the aisle and drop axles, frames, dashes (S142, S143);
  one "big truck" carries dashes and tanks (S143 p.443, R057 right side). The 100 component
  carriers (S001) are these truckers (inference).
- **End of build:** a small wheeled truck under the rear wheels; the car is pushed out to a
  testing room and run under its own power (S142, early 1913). For Sept 1913 the testing room is
  unlocated (gap G6). R018 (LoC print 197: chassis on floor rollers with an exhaust hood, haze) may
  show such a testing room; its date is uncertain (photo index: late 1913 to early 1914).

---

## 3. State B layout (moving lines)

### 3.1 Lines, lengths and heights, with dates (S001 p.136-139, leaves 159-162, page images)

| Date | Line state | Source |
|---|---|---|
| 7 Oct 1913 | one moving line 150 ft, components piled at fixed points; how it moved is not stated | p.136 |
| Oct-Dec 1913 | lengthened "by degrees to 300 feet" | p.136 |
| 30 Dec 1913 | two lines, "the cars being pushed along by hand" | p.136 |
| 14 Jan 1914 | one line endless-chain driven | p.136 |
| 19 Jan 1914 | four lines worked, one chain-driven; wheels on early; "front wheels on the floor and their hind wheels carried in 3-wheeled cradles" | p.137-138, leaves 160-161 |
| 27 Feb 1914 | **first high line** of rails with chain drive: rails **26¾ in** "above the shop floor"; the chassis "slid on its axles as pulled by the chain"; wheels applied "only a short distance before the motor-starting" | p.138-139, leaves 161-162 (26¾ verified on the page image this run) |
| "soon" after | two more high lines, **24½ in**, chain-driven, "one on each side of the middle 26¾-inch rail-line"; tall men on the 26¾-in line, short men on the 24½-in lines | p.139; p.111, leaf 134 |
| 29-30 Apr 1914 | **three** parallel high lines, each **300 ft** | p.103, leaf 126; p.139 |
| c. June 1914 | plan: 327-ft chain run + 32'6" starter; two main lines normally worked, three above a certain demand | S106 p.672; S001 p.142-144 |

So in April 1914: **Line No. 2 (middle) = 26¾ in; Lines No. 1 and 3 = 24½ in.** There is **no
"low line" in State B**; "low" appears only for the floor-level lines of Jan 1914 and the State A
floor. (Note: `architecture.md` §3 table prints "26½ in (middle line)": a typo against the page
image; conflict C1.)

### 3.2 Track construction (what the plates show; text says almost nothing)

| Element | What is known | Source | Confidence |
|---|---|---|---|
| Two elevated rails per line, chain running between them | R007: twin rails, endless chain between, sprocket idler on a frame at the south end; R008: chain "in place, but not stretched" | S001 leaves 160-161 (P, captions T) | high |
| Rail section | heavy channel or angle on edge, about 6-8 in deep (estimate from R007 against the 26¾-in height) | P/E | low |
| Rail gauge (centre to centre) | **about 3 ft, range 2.5-3.5 ft (estimate)**: the axles slide on the rails (p.138) inside a 56-in tread (S001 p.20); R007 shows the rails well inside a chassis width | E | low |
| Rail supports | pedestal legs with flared feet under each rail (R008); about 8 ft apart (estimate, range 6-10) | P/E | low |
| Chain | roller chain with links visible at rail-top level (R007); pitch, dogs or pushers not stated | P; gap | low |
| Drive | at the **north** end: tall tapering sheet-steel casings, light with a dark lower band, enclosing "the chain-driving belt" from the overhead shafting down to the line (R015/R017); "All bolts which could touch workmen in these assembling lines are fully encased" | S001 p.148 caption (T, verified); R017 (P) | high |
| Idler | at the south end, take-up frame, sprocket below rail top (R007) | S001 p.137 caption (T) | high |
| Roller frames (starter section) | long low frames of closely spaced transverse rollers on which the chassis runs on its own wheels; side members with rows of small rollers (R017); "over the pit" | S001 p.140 caption; R014, R017 (P) | medium |
| Pit | under the roller frames; a man stands in it to cap the front-axle radius-rod globe (op 41) | S001 p.147 caption, p.150 op 41 | high |
| Short incline + motor-starting drive | friction wheels in the floor; the chassis goes "down a short incline onto the motor-starting drive"; lever man on a weight lever hooked over the rear axle | S001 p.140, p.148 captions; S147 p.23 (c.1916): "revolving grooved wheels, sunk into the concrete floor, and driven by an overhead motor" | high (post-B detail medium) |
| Exhaust hose | attached at the starter (op 44); hose to a sheet-metal hood (R018) | S001 p.150 op 44; R014, R018 | medium |
| Chassis spacing on the chain | **not stated** (searched S001 leaves 125-135, 152-181; S106 v.47; AM 1913-14). Do NOT derive it from speed and output. Photo reading on a matched camera (R017, R011) is the only admissible route (gap G7) | – | gap |
| Chain speed | 72 in/min (6 ft/min), undated, c. June 1914 (S001 p.142, leaf 165, T); S147 p.22 (c.1916): 8 ft/min | conflict C3 | medium |

### 3.3 Order of operations along one line, with the supply points (c. June 1914)

Ops and men as transcribed in `sim/params/chassis_B.json` (S001 pp.142-150, leaves 165-173). The
text gives no position per operation; only the supply points have plan positions. 64 men on ops
3-45 per main line (derived sum). Over 300-327 ft that is about one man per 5 ft of line on
average (derived arithmetic, not a source; men stand on both sides).

| Zone (s, ft) | Ops | Supply |
|---|---|---|
| 0 (start, south) | 3: place rear axle (2 men) and front axle (1 man) under the frame | frames with springs from the **side line** (ops 1-2); axles: how delivered not stated (gap G8) |
| 0-54 | 4-7: front-axle fixing, lamp brackets and front mud-guards, truss-rods, rock-shaft, front spring, fender irons | parts at the line (bundles and boxes on the floor, R011, R086) |
| ≈ 54 | 7½: one gallon of gasoline into the tank on the tank bridge; 8: place gasoline tank and feed pipe (2 men) | **tank platform** overhead |
| 54-117 | 9: grease differential and universal joint ("dope gun") | – |
| ≈ 117-135 | 10: place motor, couple the universal joint (2 men) | **engine conveyors** / overhead chain-hoist rails |
| 135-177 | 11-17: mud-guard brackets, spring perch nuts, spark plugs, motor front support, globe housing, crank-case bracket bolts, grease cups | – |
| ≈ 177 | 18: place dash assembly, 4 bolts (2 men) | **dash platform** overhead |
| 177-265 | 19-32: muffler and exhaust, name plate, pedals, steering column, commutator, acetylene pipe, split pins, hood clips and blocks, plug wires, radiator studs, feed pipe, brake rod, motor pans (2 + 4 men), steering bracket, spark timing | mufflers piled at the line (R008) |
| ≈ 265 | 33: put on wheels (2 men) | **wheel chutes** (two) |
| ≈ 265-280 | 34-37: carburetor pull rod, gasoline on; 3 checkers (record numbers); steering rod globe; magneto wire, paint right-side bolts | – |
| ≈ 270-280 | 38-40: place radiator, tighten water connection, support nuts | **radiator platforms** with the radiator conveyor |
| 280-327 | 42-43 (paint left side; final inspection) may fall here or at the starter: not stated | – |
| 327-359.5 | chassis leaves the rails onto roller frames; 41: man in the pit; 44: fill water, start motor on the friction drive, exhaust hose (2 men) | starter section |
| ≈ 389 | 45: driver drives out through door D onto the John R track | – |
| John R track (outside) | creep south; tighten radiator, steering-shaft nut, carburetor; motor inspector; rear-axle test on four ball-bearing idlers under the body chute; body placed at the south end of the chute; to shipping | S001 pp.150-156 (leaves 173-179) |

Side line (ops 1-2): a chain-driven "chassis-and-springs" line, work moving **north to south**, a
press at its **north** end fixing the mud-guard brackets (S001 p.141 caption; p.142). One press and
9 men serve two main lines; "two presses and 18 men" when three are worked (p.142-144). **Its
position is not on the p.672 plan** (gap G9). R009 looks "southeast, toward the gasoline-tank
platform" from beside it, so it lies north-west of the tank platform (P); estimate: in the west
bay (X 741-768), Y ≈ 240-330, ending at the south end of the main lines (low).

### 3.4 How each sub-assembly arrived (State B)

| Item | Station (s) | Means | Source | Confidence |
|---|---|---|---|---|
| Frame with springs and mud-guard brackets | 0 | chain-driven side line N→S, press at its north end; frames stacked on edge beside it (R009) | S001 p.141-142 | high (line), low (position) |
| Rear axle | 0 | not stated; REAR AXLE ASSEMBLY is the next room south in the same building on 20 Feb 1914 (S106 p.20) | gap / inference | low |
| Front axle | 0 | not stated; FRONT AXLE ASSEMBLY is the Manchester wing strip ending at the building's SW corner (S106 p.20); front-axle line at 189 in/min (S001 p.142) | gap / inference | low |
| Gasoline tank | ≈ 54 | vertical endless chain on the John R facade lowers tanks "from Top Floor, Outside" (S001 p.156 caption, R024); TANK CONVEYOR along the kerb from Manchester Ave enters the east wall at Y ≈ 276-287 (S106 p.20); crosswise platform over all lines, "filled two-high, with tanks standing on end" (S001 p.137 caption, R007); c.1916: "comes down from the fourth floor on a conveyor outside", "drops through a chute onto a bridge", "a gasoline pump" on the bridge (S147 p.22-23) | high |
| Motor | ≈ 117-135 | trucks of 5 motors from the test blocks "to within reach of the" line (S001 p.131 caption, R025); five Engine Conveyors from the west across the lines (S106 p.672); "overhead chain-hoist rails" (S001 p.144 caption, leaf 167: two chain blocks hanging from overhead rails); c.1916 "elevated by a hoist, and lowered into place while the chassis is moving" (S147 p.23) | high (hoist), low (truck-to-conveyor link) |
| Dash assembly | ≈ 177 | crosswise dash platform (S106 p.672); DASH ASSEMBLY and DASH CONVEYOR on the 2nd floor of the Manchester wing (S001 leaf 47, Feb 1914); c.1916 "deposited by a chute from the second floor" (S147 p.23); the dash unit includes "dash, complete steering gear, coil, horn, and all wiring" (S147 p.23, post-B) | medium |
| Muffler, exhaust pipe | ≈ 177-265 | pile on the floor beside the line ("Pile of mufflers at left hand", S001 p.138 caption, R008) | high |
| Wheels | ≈ 265 | two wheel chutes between the lines (S106 p.672); racks of wheels beside the line (R013); c.1916 "vertical chutes, extending through the ceiling", wheels from the third floor "with the tires mounted and inflated" (S147 p.23) | medium |
| Radiator | ≈ 270-280 | radiator conveyor from the west, two raised radiator platforms (S106 p.672); inclined slide from the platform down to the line (R012); radiators "stored" on a bridge, "delivered by a belt conveyor" (S147 p.23, c.1916); radiator department belts 18 in wide (S001 p.282 caption, R036) | medium |
| Small parts | along the line | bundles of rods, boxes, barrels and benches between lines and columns (R008, R011, R086) | P | medium |
| Body | John R St | slid "down an incline from the second floor" (S001 p.139); later a chute with an endless-belt control, a rocking gallows frame, sling makers, "not regarded as the final thing" (S001 p.140 text, OCR; p.151 caption, page image) | high (date of the rig: gap G10) |

---

## 4. Objects to model

Plate ids: R-numbers of `docs/reference/photo_index.md`; leaves of S001. Confidence of the
dimension, not of the object's existence.

| Object | State | Count | Key dimensions | Plates | Confidence |
|---|---|---|---|---|---|
| Chassis, frame only (with springs, brackets) | B (side line, start) | stacks of 10-20 per pile on the side line (R009) | wheelbase 100 in, gauge 56 in (S001 p.20, leaf 41, verified); frame length and width not sourced (estimate: frame ≈ 11 ft x 2.8 ft) | R009, R010, leaf 165 | medium (wb), low (frame) |
| Chassis with axles (sliding on axles) | A, B | – | axles rest on the rails; no wheels until s ≈ 265 in B | leaf 165, R011, R086, R008 | high |
| Chassis with tank and motor | B | – | tank cylinder lies crosswise behind the dash (R017); motor dimensions: slice 3 | R017, leaf 167, R085 | medium |
| Chassis with dash and steering column | A, B | – | steering wheel about 15-16 in (estimate) | R057, leaf 168, R012 | low |
| Chassis on wheels | B (north end), A (late stage) | – | wheels: wood spokes (S001 p.20), white tyres in every plate; **wheel diameter 30 in (estimate**, Model T 30 x 3 and 30 x 3½ tyres, period general knowledge, not in a held source) | R013, R015-R018, R057 | medium-low |
| Chassis with body | B (John R St only) | – | touring body (R023) | R021-R023 | medium |
| Wooden horses: high stands, short horse, tall horses | A | 3 kinds per location, 100 locations | tall horses bring the frame to ≈ 30-36 in (estimate) | R057 | low |
| Rear-wheel truck (dolly) | A | a few | small wheeled truck run under the rear wheels | S142 Fig. 8 (AM38 leaf 888) | medium (form), low (size) |
| Hand trucks, "big truck" | A, B | many | four-wheel flat trucks; 5 motors per truck in B | R057 (right), R025, R023 (foreground) | medium |
| Elevated rails with stands | B | 3 lines x 2 rails | top of rail 26¾ in (L2), 24½ in (L1, L3); length 300 ft (Apr) / 327 ft (June) chain run; gauge ≈ 3 ft (E) | R007, R008, leaf 165, leaf 167, R086 | high (height, length), low (gauge) |
| Endless chain, idler (south), drive with sheet-steel casings (north) | B | 3 sets | casings rise from the line to the ceiling | R007, R008, R015/R017 | high (presence) |
| Overhead line shafting and pulleys at the drive end | B | – | under the slab | R016, R017 | medium |
| Roller frames over a pit; pit | B | 3 | starter section 32'6" long (D) | R014, R017, plan | high (length) |
| Motor-starting friction drive in the floor; weight lever | B | 3 | grooved wheels sunk in the floor (S147 p.23) | R016, R087 | medium |
| Drain boxes | B | 3 | small boxes past the starter (plan) | plan | low |
| Exhaust hose and hood | B | 3+ | sheet-metal hood (R018) | R014, R018 | medium |
| Tank platform ("bridge") with gasoline filling | B | 1, crosswise over all lines | underside ≈ 6-7 ft, top of tanks ≈ 11 ft (estimate from R007, low); tanks two-high on end, two tiers; on the plan it spans from the east wall line to beyond the west column row | R007, leaf 165, R085 | medium (layout), low (heights) |
| Tank conveyor (outside, along kerb) and vertical tank chain on the facade | B | 1 each | conveyor X ≈ 820, Y 5-281 (S106 p.20) | R024 | medium |
| Engine conveyors / overhead chain-hoist rails, trolleys, chain blocks | B | 5 tracks (plan) | tracks ≈ 4-5 ft apart across s 117-135 (S, low); two chain blocks per hoist in leaf 167 | leaf 167, R085 | medium |
| Motor trucks (5 motors each) | B | several | – | R025 | medium |
| Dash platform | B | 1, crosswise | – | plan; leaf 168 (far end) | low |
| Wheel chutes and wheel racks | B | 2 chutes; racks | – | plan; R013 | low |
| Radiator platforms, inclined radiator slide, radiator conveyor | B | 2 platforms, 1 conveyor | platform deck high enough for a camera at ≈ 10 ft (R013, estimate) | R012, R013, plan | low |
| Side line (frames and springs) with press | B | 1 (2 presses for 3 lines) | large flywheel press, wash tub beside it | R009, R010 | medium |
| Bench rows, bins, barrels, rod bundles | A, B | many | – | R008, R011, R086 | medium |
| Door D | B | 1 | wide enough for a chassis (estimate ≥ 8 ft) | plan | low |
| John R street track (angle iron) with four ball-bearing idlers; "small wooden horses" of the earlier practice | B | 1 track | 233'6" (D) | R019, R020 | high (length) |
| Body chute, gallows frame, platform, belt control | B | 1 | timber; chute box 5-24 ft out from the wall, ≈ 43 ft along it (S, p.672) | R021-R023 | medium |
| Footbridge over John R St | B | 1 | at upper-floor level | R020; S001 p.387 | medium |
| Signs and marks | A, B | – | painted sectional letters/numbers on columns (S001 p.36, T); "15" high on a column (R016); small placard on a column (R017); danger signs "everywhere in evidence" (S001 p.438) | R016, R017 | medium |
| Pendant lamps, pail on a hook, scrap bin with rods | B | – | – | R017, R018 | low |

---

## 5. Men

### 5.1 Counts and postures on the plates (all State B unless noted)

| Plate | Men visible | Postures and dress | Confidence |
|---|---|---|---|
| R057 (A) | 0 | – | high |
| R007, R008 | 0 | empty line under construction | high |
| R009 (leaf 164 upper) | about 5 | standing at a bench line, one bent over the work; caps, shirt sleeves, one in light overalls | medium |
| R010 (leaf 164 lower) | 4 | press man and 2 handlers standing; man at left in a long apron (foreman or inspector) | medium |
| leaf 165 "Placing Axles" | about 10 | several bent deeply over the rails, two crouched at the near line, others standing upright between lines | low-medium |
| R011 (leaf 166) | about 15 | standing between lines, many bent forward over chassis | medium |
| leaf 167 "Lowering Motor" (caption: "Looking to southwest") | 2 | one standing, one with a foot raised on the rail stand, guiding the motor; both in light one-piece overalls and caps | medium |
| leaf 168 "After Taking the Dash" | about 20 | standing in the aisles between lines; light overalls and dark trousers | low |
| R012 (leaf 169 upper) | 2-3 | standing | low |
| R013 (leaf 169 lower) | about 10 | standing, fitting wheels; one in a waistcoat, several light overalls, caps | medium |
| R014 (leaf 170) | 2-3 | one man standing **in the pit** below the chassis (head and shoulders at frame level), one with the exhaust hose | medium |
| R016 (leaf 171 lower) | 5-6 | driver **seated on the gasoline tank** (felt hat); lever man standing on the lever; filler; a man in bib overalls; one bent over | medium |
| R018 | 4 | drivers seated, two men standing in haze | medium |
| R020 (leaf 173) | about 15 | drivers seated, handlers standing beside the outdoor track | low |
| R023 (body drop) | about 9 | two on the chute platform, two guiding the body, one on a box at the gallows upright, a foreman in a bowler | medium-high |

Postures to animate: standing at the rail with the torso bent forward over the frame; standing
upright reaching into the chassis; crouching at the axle ends near the start (leaf 165); a foot on
the rail stand while guiding a hoisted motor (leaf 167); standing in a pit (R014); seated on the
tank as driver (R016, R018); standing on a weight lever (R016). **No plate shows a man lying
under a chassis** on the high lines; the rails put the work at about waist height, which is
S001's stated aim ("man-high" work placing; "any stooping position greatly reduces the workman's
efficiency", p.139, verified). State A (floor and horses) has no plate with men; stooping and
kneeling at the floor is a reasonable inference from S001 p.135 and p.139 (low).

Headcounts to staff (inputs, not plate counts): `sim/params/chassis_B.json` (ops 1-45 men per
line), `chassis_A.json` (500 assemblers + 100 carriers, Sept 1913).

### 5.2 Clothing against the magneto men

Magneto plates (hist_r18, sources.md): R001 (1913) caps 11 of 13, coats or jackets 5, aprons 3;
spring 1914 magneto plates: shirt sleeves 15 of 31, aprons 6 clear and 3 possible, heads bare 13.
Chassis plates (this run, low-medium, halftones): **light one-piece overalls or bib overalls are
common** (leaf 167 both men, R016, R013, leaf 168), aprons rare (only the man at the press, R010),
caps usual, drivers in felt hats, waistcoats occasional (R013). Reading: dirtier, greasier work
at the chassis lines (grease guns, under-frame work) than at the bench-height magneto line, so
overalls instead of aprons. No source text states a dress rule for either department beyond the
general safety list (S001 p.438: "A flowing tie, an open jacket, or torn sleeve").

---

## 6. Reference plates for matched cameras (slice 2)

Positions are estimates in plant feet, to be solved properly by the camera pass. Lens height =
Z above the floor. HFOV of the printed crop; 35-mm equivalent in brackets. All eight are
recorded in the ledger as public domain, **may ship**.

| # | Plate | State | Shows | Camera estimate (X, Y, Z; looking) | HFOV | Light | Rights |
|---|---|---|---|---|---|---|---|
| 1 | **R057** Colvin Fig. 11, AM v.39 p.442 (S143) | A | stationary row on horses, aisle, window wall, flared capitals | X ≈ 808, Y unknown (south end of Row 1, e.g. Y ≈ 130), Z ≈ 4.5; looking north along the row, slightly right of its axis (if §1.4 holds) | 50-60 deg (28-35 mm) | daylight from the window wall at right, no flash | PD-ship (S143) |
| 2 | **R007** S001 leaf 160, p.137 | B (Feb 1914) | south end: idler, twin rails, column, tank platform two-high | X ≈ 801 (just east of the L2 axis), Y ≈ 222, Z ≈ 5 (solved roughly here: 5.1 ft against 26¾ in); looking north, tilt ≈ -15 | ≈ 55 deg (35 mm) | flash and window mix, flat | PD-ship (S001) |
| 3 | **R008** S001 leaf 161, p.138 | B (Feb 1914) | empty line north of the tank platform, column rhythm, muffler pile | **Corrected 2026-12-15 (camera C7, D114 ruling 3, D127 ruling 5):** near line is Line No.1 (under construction), Line No.2 further left; X ≈ 817 (about 1 ft inside the east wall), Y ≈ 282 or 302 (s 55 or 75), Z ≈ 6; looking NNW, about 24 deg west of north, level with a shifted lens (`matched_cameras_slice2.md` 4.2, H1, low). Superseded: ~~X ≈ 797 (west side of L2), Y ≈ 287, Z ≈ 5; looking north, tilt ≈ -8~~ | ≈ 50 deg (H1); superseded ~~≈ 60 deg (31 mm)~~ | daylight from the far end and the right (east windows) | PD-ship |
| 4 | **R011** S001 leaf 166, p.143 (printed sideways) | B | lines in production north of the tank platform, looking NW | on or by the tank platform: X ≈ 805-815, Y ≈ 283, Z ≈ 11-13; looking NW, tilt ≈ -35 to -40 | ≈ 55 deg | daylight and flash | PD-ship |
| 5 | **R013** S001 leaf 169 lower, p.146 | B | wheel station looking north from the radiator platform; two lines, columns between | X ≈ 795 or ≈ 806 (one of the two radiator platforms), Y ≈ 500, Z ≈ 10; looking north, tilt ≈ -25 | ≈ 60 deg | flash | PD-ship |
| 6 | **R016** S001 leaf 171 lower, p.148 | B | motor start: friction drive, lever man, driver on tank, column "15" | side-on about 16 ft from the chassis, Y ≈ 575-585 (starter), Z ≈ 4.9 (horizon at the standing men's eyes, solved roughly here); facing east or west (unknown) | ≈ 60 deg | windows behind the subject plus flash | PD-ship |
| 7 | **R017** LoC print 755 (S303), = S001 leaf 171 upper | B | run-off: roller frames, drive casings, five chassis, flared capitals, board-marked soffit | **Corrected 2026-12-15 (camera C8, D107 ruling 4, D127 ruling 4):** X ≈ 809.6, Y ≈ 546.7, lens ≈ 4.6 ft, looking downstream NW, heading ≈ 316 (about 45 deg west of north), roughly placed (`r017_camera_distance.md`). Superseded: ~~low at the north end beside the roller frame, Y ≈ 590, Z ≈ 3.5; looking back south at ≈ 25 deg to the line~~ | ≈ 63 deg; superseded ~~≈ 65 deg (28 mm)~~ | even; probably flash plus window light right rear | PD-ship |
| 8 | **R023** NARA print 917 (S304), = S001 p.151 lower | B | body drop on John R St, gallows frame, facade, sun | in the street ≈ 25-30 ft from the wall: X ≈ 850-855, Y ≈ 340-350, Z ≈ 5.5; looking north-west along the wall, tilt ≈ +3 | ≈ 60 deg (31 mm) | direct sun from behind-left, morning on an east facade | PD-ship |

Alternates: R018 (LoC print 197, haze and back-lit windows at a test station; date State A/B
boundary, PD-ship medium); R015 (same negative as R017, lower quality); R021 (body chute "Looking
Northwest", caption fixes direction). Post-B, reference only for geometry: R085, R086, R087
(S147 pp.23-25).

---

## 7. Conflicts (for the lead to rule) and gaps

### 7.1 Conflicts

- **C1 Middle-line rail height in the project files.** S001 p.139 (leaf 162, page image read this
  run) and p.111 give **26¾ in**; `docs/research/architecture.md` §3 table prints "26½ in (middle
  line)". The params use 26¾. Ruling needed only to correct architecture.md.
- **C2 Line length in April 1914.** "only 300 feet long" on 29 April 1914 (S001 p.103, leaf 126)
  vs the plan's 327-ft chain run plus 32'6" starter (S106 p.672, c. June 1914). Readings: (a)
  lengthened between April and June; (b) "300 feet" is rounded; (c) 300 ft excludes something the
  plan includes. Which end moved is unknown (§1.3).
- **C3 Chain speed.** 72 in/min, undated, in the c. June 1914 text (S001 p.142) vs "a constant
  speed of 8 feet per minute" (S147 p.22, c.1915-16). Both post-date April 1914; no April value.
- **C4 Floor.** S001 p.23 (most factory floors concrete) and S147 p.23 ("sunk into the concrete
  floor", c.1916) and R017 (plain floor) vs the photo index reading of R008 ("worn wood block or
  plank"). This dossier takes concrete.
- **C5 Where State A stood.** S001 gives no building; two 600-ft rows do not fit the Feb 1914
  FINAL ASSEMBLY room (377 ft); the John R building fits them only if Rear Axle Assembly and
  Receiving were elsewhere in Sept 1913. R057's room (flared capitals, window wall) fits a
  multi-storey concrete building (John R building or Building A).
- **C6 Stand pitch vs columns in R057.** S001: 12-ft centres. R057 seems to show about one chassis
  per column bay; if the bays are the John R building's 20 ft, the photo and the text disagree.
  Readings: R057 is of the early-1913 layout (S142's visit) rather than Sept 1913; chassis stand
  crosswise and the columns read are not the 20-ft rows; or the room is another building.
- **C7 Axles on the floor vs on stands.** S001 p.135: "the front and rear axles were laid on the
  floor"; S143 p.442: rear axle "laid over" high stands, differential on a short horse, frame on
  tall horses (and the plate shows them). Probably the stands stood on the floor and S001
  simplifies; the builders need one answer for the stand heights.
- **C8 Wheel order in State A.** S001: wheels placed on the axles before "the remaining
  components"; S143 p.443: engine, dash, tank, then "The front wheels are placed in position
  first ... and, finally, the body and mud guards"; S142: wheels after the steering gear.
- **C9 Ceiling construction.** S004 (1977, via architecture.md §1.4) "concrete floors and exposed
  steel beams"; the 1914 plates show flared capitals under a flat slab (R007, R017), with a
  board-marked soffit in R017. The plates are contemporary; S004 may describe another floor or
  later work.
- **C10 Door D in Receiving.** Door D (Y ≈ 616) lies 31 ft inside the Feb 1914 RECEIVING DEPT
  (architecture.md §3.1 step 4c): the room boundary moved between February and June 1914, or the
  fit is off by ≈ 30 ft.
- **C11 Overhead supply already on 20 Feb 1914?** The Feb 1914 plan's FINAL ASSEMBLY field is
  crossed by three bars at Y ≈ 278, 380, 434 (architecture.md §1.3.1), a week before the first high
  line (27 Feb). Y 278 matches the tank platform (281); 380 and 434 do not match the June engine
  conveyors (344-362) or dash platform (404) well. Either the overhead platforms predate the high
  lines and moved, or the bars are something else.

### 7.2 Gaps, and the source that would answer each (named, not fetched)

- **G1 State A building and rows' position.** Engineering Magazine v.46 (Oct 1913-Mar 1914) or
  v.47 May 1914, the promised upper-floor plans ("will be shown next month", S106 Apr 1914 p.20);
  The Henry Ford, Ford Motor Co. photograph collection 84.1.1660 (L06 "Workers installing engines
  on Model T assembly line, 1913", Arts & Culture asset MAHn6s0dX1_oOw; reference only).
- **G2 Storey height, slab and capital dimensions of the John R building.** Original structural
  drawings (the architect's office; Ford plant engineering records, S003 at The Henry Ford;
  which office designed Factory H was not checked in this run); HAER documentation of the plant (S004 family) if it measured Factory H.
- **G3 Openings between the machine shop and the John R building, and door D's size.** Sanborn
  map of Highland Park c.1915-21 (S206, existence unconfirmed); S205 (1924 fire-insurance map,
  later).
- **G4 Column-row Y phase**: on S106 p.672 (held; just needs reading on the sharp copy).
- **G5 Gang sizes and the number of gangs in State A.** Not in S001, S142, S143. Possibly Ford
  Motor Co. Engineering Laboratory records / Sorensen papers at the Benson Ford Research Center
  (Charles E. Sorensen papers; accession not checked); Nevins 1954 (S015) or Hounshell (S014) for secondary hints.
- **G6 State A testing room** (where S142's truck took the cars). S142 says only "testing room";
  the Feb 1914 plans do not label one in the John R building. Engineering Magazine v.46.
- **G7 Chassis spacing on the chain, chain pitch, dogs.** A better scan of S001 (HathiTrust
  `mdp.39015002059551`) or S106 v.47 Aug 1914 halftones of leaves 160, 161, 166 and 171 for a
  photogrammetric reading; Ford Motor Co. drawings of the chassis line (Benson Ford, plant
  engineering).
- **G8 Axle delivery to the line start** (op 3). S106 v.47 Aug-Sep 1914 (front and rear axle
  chapters) and the S001 front-axle chapter p.159 ff. (held, not read for this point in this run).
- **G9 Side line position and length.** Not on p.672. Better scan of leaf 163 or a wider plan.
- **G10 Date of the John R track and body-chute rig.** S001 gives none; whether they existed on 30
  April 1914 is open. Ford News / Ford Times 1914 issues; S106 Aug 1914 (same text).
- **G11 Frame dimensions and wheel diameter** (for the chassis models). Ford parts price lists
  1913-14 (S151 family) or the 1914 Ford Manual (S152, held as text: not searched for these in this
  run); a period tyre table.
- **G12 Wheel-chute and dash-supply form in April 1914.** S147 describes c.1916 vertical chutes
  from the third floor and a dash chute from the second floor; whether these existed in April 1914
  is not stated in S001. Engineering Magazine v.47 Aug 1914 halftones (better copies of leaves
  168-169).
- **G13 Tank platform, radiator platform and dash platform heights.** No text. Matched-camera
  solve of R007 and R013 is the practical route.

---

## 8. Proposed changes (not made; for the lead)

1. `world/layout/plant.json` `bldg.johnR.storeyHeights`: ground storey 16 ft (estimate) → **13 ft,
   range 12-15** (estimate, §1.1); keep the source as estimate with this dossier as basis.
2. `docs/research/architecture.md` §3 table: "26½ in (middle line)" → 26¾ in (C1).
3. `sim/params/chassis_A.json`: gaps for gang movement, stands and removal can now cite S142/S143
   (early and Sept 1913): gangs move from stand to stand; three kinds of wooden horse; truck under
   the rear wheels to a testing room. The `work_height` gap stays a gap (frame on tall horses, height
   estimated only). Date tag: S142 is early 1913, before State A.
4. Add a State A layout file only after C5 and C6 are ruled; until then place the rows by §2 as an
   estimate.
5. Add a `floor: concrete` entry for the John R building (S001 p.23; S147 p.23; R017).
