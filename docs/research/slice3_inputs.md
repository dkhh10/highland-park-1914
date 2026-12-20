# Slice 3 inputs: motor assembly, transmission work, block test, links (State A Sept 1913, State B April 1914)

Author: historian (slice-3 run), 2026-12-20, branch `hist-slice3` from main 734e7216. Under D209
(simulation of slices 3-5 may run ahead of slice 1's visual gate). Inputs only: every output
figure met in the sources is in `docs/research/slice3_targets_proposal.md`, never in `sim/`.
Holdout hygiene: `eval_private/`, `docs/research/kpi_evidence_chassis.md`,
`docs/research/d001_evidence.md` and `docs/predictions/` were not opened or grepped; no chassis
input was changed (`chassis_A.json`, `chassis_B.json`, `chassis_estimates.json` untouched).

## 1. What was read, and how

| Source | Pages | How read |
|---|---|---|
| S001 (Arnold and Faurote 1915) | pp.102-103, 105-109, 111, 113-127 (motor chapter, leaves 125-150), 129-134 (motor-test blocks, leaves 152-157), 282-286 (conveyors, leaves 305-309), 323 (transmission test machine, leaf 346) | Page images rendered from `docs/reference/S001/raw/*.pdf` at 150 dpi, doubtful figures at 200-300 dpi. Every number in the motor list was read on the image |
| S145 (Colvin, American Machinist 1913) | v.38 no.24, 12 Jun 1913, pp.973-976 ("Machining the Ford Cylinders-II", leaves 1131-1133); v.39 no.3, 17 Jul 1913, pp.95-98 ("Methods Used on the Ford Transmissions", leaves 100-103) | Local Internet Archive text layer (`docs/reference/periodicals/american-machinist/raw/`), good OCR; page images not seen |
| S143 (Colvin, American Machinist 11 Sep 1913) | p.442 | Local text layer |
| S106 (The Engineering Magazine) | v.47 May 1914 p.203 (motor staffing); v.48 pp.346, 349, 351 (conveyor chapter) | HathiTrust full-text search snippets via Firecrawl (3 calls, 3 credits); page images not seen |
| S147 (Ford Factory Facts, printed 1916) | pp.19, 21 | Local spread images. Post-State B (architecture.md section 8): corroboration only |
| `docs/research/architecture.md`, `periodicals.md`, `piston_bench_count.md`, D198/D199 | as cited | Project notes |

Not found: any list of transmission-cover or transmission operations with names or times; any
motor-line speed, spacing or height; any 1913 motor operation list. Searched: S001 pp.101-135,
282-286, 315-323; American Machinist v.38-41 text layers (grep "Ford" with motor, assembl,
transmission, test); The Engineering Magazine v.48 full-text search ("transmission assembling",
"transmission cover").

## 2. Tables produced

| File | Params (sourced / estimate / gap) | Operations | Operation fields |
|---|---|---|---|
| `sim/params/motor_B.json` | 33 / 2 / 5 | 91: 85 motor-list entries, 4 piston-and-rod bench, block test, truck link | workers: 88 sourced, 1 derived, 2 gap; time: 89 sourced, 1 derived, 1 gap |
| `sim/params/motor_A.json` | 13 / 4 / 2 | 87: the 85 list operations carried back, 1 old-style piston bench, 1 test | workers: 84 estimate, 1 sourced, 2 gap; time: 86 estimate, 1 gap |
| `sim/params/transmission_A.json` | 5 / 1 / 2 | 24: 23 unnamed cover operations, 1 test | workers 23 estimate; all times gap |
| `sim/params/transmission_B.json` | 11 / 1 / 2 | 24: 23 unnamed cover operations, 1 test | workers 23 sourced; all times gap |

All four load with `indexTables` together with the existing tables (no duplicate ids); every
non-gap source resolves in `docs/sources.md`; the leakage scan (`scorer/checks/leakage.ts`,
patterns plus targets) has no hit. Note for check 7's estimate share: `motor_A.json` adds 170
estimate fields (the 1914 times and crews carried back to 1913).

## 3. Motor assembly, State B (about May 1914, used for April 1914)

Facts (all S001, page images):
- Full-length assembling ways first tried in **November 1913** (pp.115-116). On 8 May 1914 the
  motors "are moved by hand" along the lines (p.116); p.103 says of 4 May 1914 "chain-driven on
  rails" (conflict C-M1).
- **Two** motor-assembling lines: op 70 "One man will take care of two lines" (p.124); "two
  widely separated lines of motor assemblers" (p.282, late 1914). The list itself has a "FIRST
  ASSEMBLING LINE" (ops 1-28) and a "SECOND ASSEMBLING LINE" (ops 29-84) (C-M2).
- Cam-shaft and gear sub-assembly (ops 36-43) "worked on a bench level with the assembling
  lines" (p.121); ops 44-47 on a gray-iron flat-top bench of line height (p.120 caption); timing
  (op 59) on a separate iron-top bench of line height, "Americans and all-around machinists"
  (p.122 caption); piston-and-rod assembly a separate job on its own bench (p.123).
- Transport within the line: cylinders over a hot plate before babbitting (p.113); a revolving
  wheel through a hot bath (op 10, p.113); an inclined gravity roller carrier to the off-line
  water test (op 19 1/2, p.116); a gravity slide to op 28 (p.117); the motor turned half around on
  the ways at op 72 (p.122); removed at the line end to "a small wooden stand on rollers" (op 84,
  p.124), numbered and its starting crank tried "as the motor stands on the small truck" (p.125).
- The saving is put down to "the continuous line assembling, to the installation of
  work-carrying chutes, and to holding the motor as nearly as may be at one level" (p.116).
- Staffing inputs: 472 men, 8 hours, 8 May 1914 (S001 p.116); 500 men in March 1914 (S106 May
  1914 p.203, OCR snippet). Boundary of the count not stated.

Reading of the list's columns. "Number of Men" and "Time, Sec." are read as the crew working on
one motor at that operation and the elapsed time of the operation on one motor; op 27 prints "1
... 160, or 2 ... 98", which only makes sense as elapsed time with that crew. Man-seconds per
operation = men x time. The number of parallel positions per operation (how many motors are
worked at once at an operation) is not printed (C-M3). Op 66 "Hand transmission" has no men
("..") and 235 s; op 70 is 0.5 man per line (derived); op 19 1/2 prints 1 s (read at 300 dpi;
confidence low).

The operation list (transcribed from the page images; the JSON carries each row with its quote):

| Op | Operation (S001 wording, shortened) | Men | Time s | Page (leaf) | Segment |
|---|---|---|---|---|---|
| 1 | Put cylinder on hot plate and plug holes with asbestos | 2 | 6 | 118 (141) | 1st line |
| 2 | Put cylinder on babbitting fixture | 1 | 4 | 118 (141) | 1st line |
| 3 | Put on babbitting bar and plates | 1 | 7 | 118 (141) | 1st line |
| 4 | Pour babbitt | 1 | 4 | 118 (141) | 1st line |
| 5 | Take off babbitt bar and plates | 2 | 6 | 118 (141) | 1st line |
| 6 | Take off cylinder | 1 | 3 | 118 (141) | 1st line |
| 7 | Chop gates | 1 | 12 | 118 (141) | 1st line |
| 8 | Peen babbitt | 1 | 11 | 118 (141) | 1st line |
| 9 | File gates | 1 | 15 | 118 (141) | 1st line |
| 10 | Wash cylinders | 2 | 18 | 118 (141) | 1st line |
| 11 | Clean out chips and knock out babbitt chips | 1 | 5 | 118 (141) | 1st line |
| 12 | Put in broaching tools in 8 push-rod guide holes | 1 | 30 | 118 (141) | 1st line |
| 13 | Take cylinder from rack and broach 8 holes in punch press | 1 | 13 | 118 (141) | 1st line |
| 14 | Seat 8 valve seats in 8-spindle press | 1 | 101 | 118 (141) | 1st line |
| 15 | Put in valves in motor while other one grinds valves | 1 | 71 | 118 (141) | 1st line |
| 16 | Wash and inspect valves | 2 | 32 | 118 (141) | 1st line |
| 17 | Steam cylinder. Blow out with 72 steam jets | 2 | 33 | 118 (141) | 1st line |
| 18 | Put valves back in cylinder | 1 | 8 | 118 (141) | 1st line |
| 19 | Assemble springs and spring seats to motor | 4 | 21 | 118 (141) | 1st line |
| 19 1/2 | Water-test cylinder. Made outside of the line | 1 | 1 | 118 (141) | 1st line |
| 20 | Assemble valve-spring seat pins | 1 | 45 | 118 (141) | 1st line |
| 21 | File burrs from cylinder case and gauge holes with bolts | 1 | 14 | 118 (141) | 1st line |
| 22 | Assemble front and center bearing with liners and bolts | 1 | 20 | 119 (142) | 1st line |
| 23 | Assemble rear cap and bolts and put on 2 nuts | 1 | 25 | 119 (142) | 1st line |
| 24 | Tighten nuts on front bearing and put 2 nuts on center bearing | 1 | 25 | 119 (142) | 1st line |
| 25 | Tighten center-bearing bolt nuts | 1 | 24 | 119 (142) | 1st line |
| 26 | Tighten main bearing and take case from bench | 1 | 21 | 119 (142) | 1st line |
| 27 | Take cylinder from lime. In lathe, ream. Put on slide | 1 (or 2) | 160 (or 98) | 119 (142) | 1st line |
| 28 | Round corners of bearings, special Ford machine | 1 | 35 | 119 (142) | 1st line |
| 29 | Take off caps, punch oil holes, countersink and mark caps | 1 | 124 | 119 (142) | 2nd line |
| 30 | File angle on bearing, wipe out dirt and chip gear cover and lay crank in place | 1 | 100 | 119 (142) | 2nd line |
| 31 | Oil-stone crank-shaft and fit liners below bearing caps | 1 | 100 | 119 (142) | 2nd line |
| 32 | Put in 6 bearing bolts, tighten nuts on main bearing bolt and tighten nut on one center bearing bolt | 1 | 115 | 119 (142) | 2nd line |
| 33 | Tighten front bearing nuts and one center bearing nut | 1 | 105 | 119 (142) | 2nd line |
| 34 | Put in cotter pins and clean out front-cover end with wire brush | 1 | 100 | 119 (142) | 2nd line |
| 35 | Run in crank-shaft | 2 | 105 | 121 (144) | 2nd line |
| 36 | Ream bearing | 1 | 7 | 121 (144) | cam-shaft bench |
| 37 | Break bearing | 1 | 10 | 121 (144) | cam-shaft bench |
| 38 | File bearing | 1 | 14 | 121 (144) | cam-shaft bench |
| 39 | File off burrs on cam-shaft flange | 1 | 9 | 121 (144) | cam-shaft bench |
| 40 | Assemble front bearing to cam-shaft | 1 | 10 | 121 (144) | cam-shaft bench |
| 41 | Assemble spring to bearing and assemble center bearing | 1 | 14 | 121 (144) | cam-shaft bench |
| 42 | Assemble gear to cam-shaft | 1 | 44 | 121 (144) | cam-shaft bench |
| 43 | Test out size of cam-shaft gear | 1 | 10 | 121 (144) | cam-shaft bench |
| 44 | Drive brass bushing in case and line-ream same | 1 | 70 | 121 (144) | 2nd line |
| 45 | Assemble push rods in push-rod guides | 1 | 52 | 121 (144) | 2nd line |
| 46 | Drive cam-shaft in cylinder and blow out motor | 1 | 53 | 121 (144) | 2nd line |
| 47 | Put in cam-bearing set screws and inspect and take push rods from below the valves | 2 | 60 | 123 (146) | 2nd line |
| 48 | Gauge pin bearing on crank-shaft and scrape off burrs on cylinder bores | 1 | 57 | 123 (146) | 2nd line |
| 49 | Fit pistons | 3 | 70 | 123 (146) | 2nd line |
| 50 | Fit rings to pistons | 1 | 24 | 123 (146) | 2nd line |
| 51 | Stone burrs on crank-shaft pins and turn over motor | 1 | 85 | 123 (146) | 2nd line |
| 52 | Mark caps on rods and retry pistons and pull wire from water jacket | 1 | 28 | 123 (146) | 2nd line |
| 53 | Take off caps and file same | 2 | 106 | 123 (146) | 2nd line |
| 54 | Put on two top rings and push pistons in cylinder | 1 | 50 | 123 (146) | 2nd line |
| 55 | Pull No. 1 and No. 4 rods to crank pin and put on nuts and cotter pins | 1 | 60 | 123 (146) | 2nd line |
| 56 | Turn over crank and assemble No. 2 and No. 3 rods and caps to crank | 1 | 63 | 124 (147) | 2nd line |
| 57 | Assemble nuts and cotter pins to No. 2 and No. 3 rods and take motor off bench | 1 | 75 | 124 (147) | 2nd line |
| 58 | Belt piston in belting-out stand. Run in pistons in cylinders | 2 | 55 | 124 (147) | 2nd line |
| 59 | Time motor. Separate bench operation | 1 | 355 | 124 (147) | timing bench |
| 60 | Drive studs by machine - 6 studs | 1 | 45 | 124 (147) | 2nd line |
| 61 | Clean cylinder and put on head and gasket and drive 15 bolts | 2 | 48 | 124 (147) | 2nd line |
| 62 | Tighten 15 cylinder-head bolts and put in 4 bogus plugs | 1 | 45 | 124 (147) | 2nd line |
| 63 | Put on magneto coil | 1 | 51 | 124 (147) | 2nd line |
| 64 | Wire coil and put in oil tube and clamp and gauge coil | 1 | 38 | 124 (147) | 2nd line |
| 65 | Assemble cylinder front cover | 1 | 50 | 124 (147) | 2nd line |
| 66 | Hand transmission | .. | 235 | 124 (147) | 2nd line |
| 67 | Assemble fan pulley | 1 | 60 | 124 (147) | 2nd line |
| 68 | Assemble commutator | 1 | 80 | 124 (147) | 2nd line |
| 69 | Inspect motor and blow out valve doors | 1 | 53 | 124 (147) | 2nd line |
| 70 | Blow out motor. One man will take care of two lines | .. (text: 1 man for 2 lines) | 25 | 124 (147) | 2nd line |
| 71 | Put on bands, universal ball cap, pan on motor and put in pan bolts | 2 | 61 | 124 (147) | 2nd line |
| 72 | Tighten bolts with electric drill and turn motor on ways | 2 | 65 | 126 (149) | 2nd line |
| 73 | Put two front-cover bolts in pan and put transmission-cover gasket on cylinder | 1 | 78 | 126 (149) | 2nd line |
| 74 | Assemble transmission cover to motor and put in two rear bolts | 1 | 70 | 126 (149) | 2nd line |
| 75 | Tighten engine-pan bolts and put in cotter pins | 2 | 75 | 126 (149) | 2nd line |
| 76 | Adjust bands | 1 | 60 | 126 (149) | 2nd line |
| 77 | Put in transmission cover-to-pan bolts and put on nuts | 2 | 70 | 126 (149) | 2nd line |
| 78 | Tighten transmission cover-to-pan bolts and put in cotter pins and oil | 2 | 72 | 126 (149) | 2nd line |
| 79 | Assemble slow-speed connection and adjust same | 1 | 67 | 126 (149) | 2nd line |
| 80 | Assemble exhaust and intake pipe clamps and 6 screws in transmission-cover door | 1 | 55 | 126 (149) | 2nd line |
| 81 | Assemble magneto contact and tighten transmission-cover-door screws | 1 | 71 | 127 (150) | 2nd line |
| 82 | Assemble exhaust and intake pipes with carburetor | 1 | 50 | 127 (150) | 2nd line |
| 83 | Put on side and top water connections | 1 | 55 | 127 (150) | 2nd line |
| 84 | Paint motor - remove from line | 1 | 68 | 127 (150) | 2nd line |

## 4. Motor assembly, State A (September 1913)

- Method: "Motor assembling on separate benches" in October 1913 (S001 p.116); the ways came in
  November 1913. September is assumed equal to October (no change recorded). An undated trial of
  moving the crankshaft-placing job ended in an accident and stopped new installations "for a
  time" (p.115).
- Bench layout (June 1913): parts bins in the centre of the benches, assemblers on either side;
  motors "in all stages of completion" on the benches (S145, AM 12 Jun 1913 p.975, Fig. 23).
  The cylinder-preparation machines (broaching press, valve-seating machine, steam box with a jet
  for every opening, water test) and belt-driven crankshaft running-in stands for two motors each
  existed then (S145 pp.973-975, Figs. 18-24).
- Men per motor: "one or two men assemble the entire motor" (S147 p.21, 1916, a retrospective
  comparison; low confidence); "first-class American mechanics" (S001 p.103).
- Staffing input: 1,100 men, 9 hours, October 1913 (S001 p.116) (date conflict C-M4).

### 4.1 Work content in 1913 (estimate, decision needed: C-M7)

No 1913 operation list or time exists in the sources read. `motor_A.json` carries the 85 entries
of the May 1914 list with their printed times and crews as **estimates (lower bound)**, and adds
`motor.A.bench.walking_share` = 0.444 (4 of 9 hours walking, the motor-assembling foreman's
stop-watch finding on the one-man piston-and-rod bench in the same department, S001 p.106). The
share is a comparable-operation estimate; I did not compute what share would reproduce any
output. The lead decides whether the baseline uses it or zero; either way it must be fixed before
the first slice-3 run.

### 4.2 Piston-and-rod bench (feeds op 49 in both states)

- State B (new style, D199 ruling 3): 2 benches, 3 men a side and 1 inspector per bench (p.108);
  operation 1, 2, 3 each 10 s; inspection about 8 s plus 2 s to shelve by one of four weight
  classes (pp.108-109); vises 60 in apart (p.109); rejects go back to the assemblers for a larger
  or smaller pin (p.109), reject rate not given.
- State A (old style): 2 benches of 14 men, 7 vises a side, no slide, no inspector, one man doing
  six operations (pp.106, 108). The printed "Time 3 minutes and 5 seconds" (p.108) is the 9-hour
  day divided by the per-man daily count printed with it, so it is an output (targets
  proposal); the operation time is a gap.

### 4.3 Estimate options for the gaps (not applied)

For the lead, if State A piston benches must run: (a) the new-style element times (3 x 10 s)
plus the walking share of 4.1; (b) an MTM build-up as for the magneto line (S133). Neither is in
the tables.

## 5. Block test and motor test

| | State A (June 1913, S145) | State B (1 June 1914, S001 pp.131-133) |
|---|---|---|
| What is tested | the power-plant unit: motor with transmission, crank case and transmission covers, clutch levers | motor with transmission (the stand holds the transmission shaft in line with the armature) |
| Drive | "an independent electric motor" on a small truck, coupled to the transmission shaft, "at varying speeds" | Westinghouse DC shunt motor, 20 hp, 230 V, 73 A, 750 rpm |
| Duration | "for a specified length of time" (value not printed) | until the ammeter falls to 20 A at 750 rpm, "say, from 3 to 5 minutes"; elastic: "each motor is given as much time on the block as may be, but the floor must be kept clear of untested motors" |
| Stands | a number (count not printed); separate crankshaft running-in stands, 2 motors each | 19 blocks ("This number will soon be increased") |
| Men | inspector gives the O.K. | head tester, 1 assistant, 1 tester per block, "enough helpers" |
| Faults | not stated | 50 listed faults (my count of p.133) noted on cards wired to the motor; motor to the 4-man repair department, then back to the block "until the motor shows no faults"; fault rate not printed |
| Record | not stated | Form No. 386 in triplicate; two copies travel with the motor to the chassis line |
| Gas and spark | none: motors first fire after the car is assembled (S145 p.976) | not stated |

The Feb 1914 plan has a BLOCK TEST bay east of MOTOR ASSEMBLY and a separate MOTOR TEST label in
the yard east of John R Street (architecture.md section 3); see C-M10.

## 6. Transmission work

- **Transmission cover**: split in June 1913 into 23 operations "not on rails but on flat-top
  metal tables" (S001 p.115); pushed along an iron table from man to man (p.102); "At the present
  time 23 men, each working one of the 23 operations for 8 hours" (p.115, mid-1914); photograph
  "Assembling Transmission Casings": two gray-iron flat-top benches of different heights (p.111).
  No operation names or times.
- **Transmission on the flywheel magneto** (98 lb with magnets, p.285 caption): tested before
  coupling to the motor on a machine with band levers for low speed, reverse and brake, the unit
  lifted with tongs on a short overhead track (S145, AM 17 Jul 1913 p.98); a special test machine
  "located in the transmission-assembly line", testing "in a very short time" (S001 p.323, undated,
  published 1915). How the gearset was assembled onto the flywheel is not described.
- By late 1914 the magneto and transmission share one line; its last man puts each unit on an
  inclined chain elevator serving two gravity chutes, switched by one man on bell signals, to
  racks within reach of the motor assemblers; 300-lb spring brake and a 6-in sliding bail at the
  delivery end (S001 pp.284-286; S106 v.48 pp.349, 351). Installation date not printed.

## 7. Links

| Flow | From | To | How | Distance | Batch | Date and confidence |
|---|---|---|---|---|---|---|
| Rough cylinders | cylinder machining (south of the cylinder dept, Feb 1914 plan) | op 1 | not stated (S147 1916: assembly "begins at the point where the cylinder machine shop ends") | gap | gap | B: low |
| Flywheel with magnets | magneto line (slice 1) | transmission assembly | B: gap; late 1914 same line | gap | 1 | low |
| Transmission (98 lb) | transmission assembly | motor op 66 | late 1914: chain elevator, 2 gravity chutes, racks | estimate 55 ft (adjoining bays, Feb 1914 plan); text says "considerable distance south" | 1 | low (C-M8) |
| Transmission cover | cover benches | motor ops 73-74 | gap | gap | gap | - |
| Piston and rod assemblies | piston-and-rod benches (4 weight shelves) | op 49 | shelf rack beside the line (R114) | gap | gap | medium |
| Cam-shaft and gear | cam-shaft bench | op 46 | bench level with the line | adjacent | 1 | medium |
| Brake bands | fourth floor | op 71 | B: hand truck (belt installed Aug 1914) | gap | gap | medium |
| Small finished parts | fourth floor | motor lines | late 1914: overhead belt and long gravity slides | 115-255 ft (architecture.md estimate) | - | low |
| Motor | line end (op 84) | block test | small wooden stand on rollers / small truck | gap (adjoining bays) | 1 | medium |
| Tested motor | block test | chassis engine conveyors (chassis op 10) | truck | estimate 384 ft rectilinear (281 ft straight) | 5 | B: high for the batch, low for the distance |
| Motor, State A | test frame | stationary chassis floor | gap; parts in general came in lots for 50 cars (S143) | gap | 50 (low) | low |

The chassis side of the last link is frozen (chassis_B.json op 10, `chassis.B.motor_delivery.truck_capacity`);
`motor.B.link.chassis.batch` repeats that fact under a motor id, so an engine-supply scenario must
reference only one of them. Under D209 that scenario stays separate and off by default.

## 8. Conflicts for the chief architect (proposed resolutions)

- **C-M1 Motor-line drive, May 1914.** S001 p.103 (4 May 1914): "chain-driven on rails". S001
  p.116 (8 May 1914): "moved by hand". Same book, four days apart; p.103 is a summary paragraph
  also printed in S106 July 1914 p.512. Proposal: hand-pushed baseline (detailed passage, "now",
  and op 72 turns the motor by hand on the ways); chain drive as a declared sensitivity, which
  would need a speed and spacing that no source gives.
- **C-M2 Line arrangement.** "First assembling line" ops 1-28 and "second assembling line" ops
  29-84 (S001 pp.118-119, caption p.118) against "two motor-assembling lines" in parallel (p.124 op
  70; p.282 and p.285 = S106 v.48). Proposal: two complete parallel lines, each a first and a
  second segment as listed, because op 70 is the only operation marked as shared between lines.
  Alternative: one first line feeding two second lines.
- **C-M3 Meaning of the columns and station replication.** The list gives men and seconds per
  operation; it does not say how many motors are worked at once at an operation. Op 59 has 1 man
  and 355 s, and its caption speaks of "all men at this bench". Proposal: time = elapsed time per
  motor with the printed crew; parallel positions per operation is a sim structure decision. Two
  input-only options: one position per operation per line; or positions allocated from a staffing
  input (472 or 500 men) in proportion to men x time. Using any output to size positions would be
  back-solving.
- **C-M4 Staffing dates.** 1,100 men in October 1913 (S001 p.116) against 1,100 men "a year and a
  half" before March 1914, i.e. about autumn 1912 (S106 May 1914 p.203); 472 men on 8 May 1914
  (S001 p.116) against 500 men in March 1914 (S106 p.203). Proposal: State A uses S001's October
  1913 figure (one month from September); State B uses 500 (March 1914) as nearer to April, with
  472 as the alternative; both carry the unknown boundary.
- **C-M5 Labour per motor (targets, not inputs).** S001 p.103 and p.116 differ in date (October
  vs November 1913) and in the May 1914 value (4 May vs 8 May arithmetic); S106 July 1914 p.507
  has a third wording. Details in the targets proposal.
- **C-M6 Work content against labour (targets side).** The summed man-seconds of the printed list
  cover well under half of S001's own labour per motor. The list omits handling, waiting,
  pushing, the piston-and-rod and transmission jobs, testing and any carriers, or the time column
  means something else. No input is changed for this; it is recorded before any run, as D007 (e)
  did for the magneto.
- **C-M7 State A work content.** No 1913 source; estimate = 1914 list as lower bound, optional
  walking share from the piston bench (section 4.1). Decision for the lead.
- **C-M8 Transmission-line position.** Feb 1914 plan: TRANSMISSION ASSEMBLY adjoins MOTOR
  ASSEMBLY on the north (S106 v.47 p.20). Late-1914 text: "a considerable distance south of the
  two motor-assembling lines" (S001 p.285; S106 v.48 p.349). Already in architecture.md section 6.
  Proposal: plan for State B (closer in date); the text describes a later layout.
- **C-M9 What "transmission" means.** S001 p.115 calls the transmission-cover output "transmission
  assemblies"; p.285 uses "transmission and magneto assembly" for the 98-lb flywheel unit; op 66
  "Hand transmission" has no men and 235 s. Proposal: two separate jobs (cover; gearset on
  flywheel); op 66 time kept as printed with men a gap, flagged.
- **C-M10 Block test versus "MOTOR TEST".** S001's motor-test blocks (19 in June 1914) and S147's
  "final operation in the motor assembly line is the block test" fit the BLOCK TEST bay beside
  MOTOR ASSEMBLY on the Feb 1914 plan; the same plan also labels MOTOR TEST in the yard east of
  John R Street. Proposal: the blocks are in the BLOCK TEST bay; the yard label is unexplained.
- **C-M11 Test method changed (not a conflict, two dates).** June 1913: run "for a specified length
  of time ... at varying speeds" (S145). June 1914: run until 20 A at 750 rpm, 3-5 min, elastic
  (S001 p.132). Each state uses its own.
- **C-M12 Old-style piston time.** S001 p.108 "Time 3 minutes and 5 seconds" equals the 9-hour
  day over the per-man count printed with it: treated as output, not operation time.
- **C-M13 Op 19 1/2 time.** Printed 1 s for the off-line water test (read at 300 dpi). Kept as
  printed, confidence low; the op is outside the line.
- **Correction to `periodicals.md` C3:** S001 p.116 reads **226** minutes on the page image (the
  note had "about 230" from OCR). Recorded in the targets proposal.
- **Caption numbering:** p.117's caption labels a lathe-reaming photo "Operation 36" while the
  list's reaming in a lathe is op 27 and op 36 is "Ream bearing" on the cam-shaft bench; the
  slide in the same caption feeds op 28. Not material for inputs.

## 9. Gaps (inputs the sim will need that no source gives)

Motor: parallel positions per operation; spacing, pushing time and line height; buffers between
operations and at the line end; how the first segment feeds the second; test-block helpers,
on/off time, fault rate and repair time; truck crew, trip time and route; 1913 work content,
bench count and test frames. Transmission: names and times of the 23 cover operations; the
gearset assembly; test time and machine count; rack capacities. Links: April 1914 delivery of
finished parts and of transmissions; State A delivery of motors to the chassis floor.

## 10. Holdout hygiene

Pages read that also print chassis-line output figures, skipped and not reported: S001 p.103
(leaf 126, first half), p.127 (leaf 150, plant capacity sentence), p.131 caption (leaf 154,
daily figure after "5 Motors Each"); S106 v.47 p.203 (the search snippet printed chassis time
figures). None of these values was copied into any file. `docs/research/periodicals.md` was
grepped for motor and transmission lines only.

## 11. Rights

S001, S106, S143, S145, S147: US publications 1913-1916, public domain; text quoted in short
excerpts with page and leaf. No image was added to the repository; page renders stayed in the
session scratchpad.

## 12. Op 59 and the men column (re-read)

Historian re-read, 2026-12-20, branch `hist-op59` from main 72495112. Read from the page images
only: S001 leaves 138-147 and 149 rendered from `docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`
at 300 dpi, with crops of the op 59-71 rows and of the p.122 caption. The scan is natively
150 ppi (`pdfimages -list`: 970 x 1452 px per leaf), so 300 dpi is an upsample. Every digit
and mark quoted below is unambiguous at that level. No simulation output was read and no sim
was run. The holdout files were not opened.

### 12.1 What is printed for op 59

- **List row**, S001 p.124 (leaf 147), under the column heads "Number of Men" and "Time, Sec.":
  "59. Time motor.  Separate bench operation ............ 1   355".
  - Men 1, time 355.
  - `motor_B.json` `motor.B.op59` has 1 and 355. There is **no transcription error**.
- **Caption**, S001 p.122 (leaf 145), "Operation 59—Ford Motor Assembly":
  > "On a separate iron-top bench of the same height as the assembly lines, the gap between
  > lifter and valve stem is fixed to gauge. If the gap is too great the valves are ground down
  > in the seat. If it is too small the valve-stem ends are ground off. The workman reaching
  > upward on the right is grinding off the stem end on a high-up emery-wheel. All men at this
  > bench are Americans and all-around machinists; they see that the valves are correctly timed
  > and the motor assembly so far as completed is correct."
- **What the caption covers:** operation 59 only. It is headed "Operation 59", and the other
  caption on the leaf is op 72. "This bench" is the op 59 timing bench.
- **Men at the bench:** the caption gives no number. It speaks of several men at once
  ("All men", "they"), and the grinding it describes ("The workman ... grinding off the stem
  end") is part of the op 59 work.
- **The photograph** (undated; the list is "now, May 8, 1914", p.116) shows **four men**. Two
  stand at the left of the bench, each at a cylinder block. Two stand at the right, one in an
  apron at the emery-wheel side.
  - It shows at least two blocks on the bench and its roller rails.
  - It is my count from one photo. Whether all four men were doing op 59, and whether the
    bench served one line or both, is not stated.

### 12.2 Does the book define the "Men" column?

**No.** No headnote, footnote or text passage defines it. The passages that bear on it, all
verbatim from the page images:

1. **S001 p.116 (leaf 139):** "A complete list of the motor-assembling operations is given on
   pages 118–127, each followed by the time of performing the operation."
   - This defines only the time column, as the time of performing the operation. It does not
     say per motor, per man or per station, and it does not mention the men column.
2. **S001 p.117 (leaf 140):** "A number of the most typical operations are illustrated; and
   inspection of the machines and methods thus shown, together with the descriptive legends and
   the data of the number of men employed on each job, will give a much more comprehensive idea
   of Ford practice in this department than could be obtained from any mere verbal description."
   - This is the only gloss on the men column: "the number of men employed on each job". Read
     literally, it is a headcount on the job, not men per motor.
3. **S001 p.118 (leaf 141), p.119 (leaf 142), p.121 (leaf 144), p.123 (leaf 146), p.124 (leaf
   147), p.126 (leaf 149):** column heads "Number of / Men" and "Time, / Sec." only. Segment
   heads "FIRST ASSEMBLING LINE" (p.118) and "SECOND ASSEMBLING LINE" (p.119). No unit, and no
   "per motor" or "per line".
4. **S001 p.119 (leaf 142), op 27:** "27. Take cylinder from lime. In lathe, ream. Put on
   slide... 1 160 / or 2 98".
   - Two crews with two times for one job. The time falls when a second man is added, so the
     men figure behaves as the crew working one motor and the time as elapsed time with that
     crew.
5. **S001 p.124 (leaf 147), op 70:** "70. Blow out motor. One man will take care of two
   lines.... .. 25".
   - The men column is "..", and the crew is given in the text. The book uses the men column
     for a crew at a work place, and says in words when one man covers more than one line.
6. **S001 p.121 (leaf 144):** "Operations 36 to 43, inclusive, serve to place the cam-shaft and
   gear assembly and are worked on a bench level with the assembling lines." This is location
   only.
7. **S001 p.123 (leaf 146):** "Piston and rods assembling is a separate job, on
   piston-and-rod-assembling bench."
   - The word "job" here means a whole sub-assembly, outside the list. "Job" on p.117 is
     therefore not plainly "list entry".
8. **S001 p.123 caption (leaf 146), op 78:** "Placing this oil-measuring device overhead saved
   the work of five men."
   - Here the authors count men per task across the department, not per motor. This is weak
     support for the headcount reading of p.117.
9. **S001 p.115 (leaf 138), transmission cover, mid-1914:** "At the present time 23 men, each
   working one of the 23 operations for 8 hours, ..."
   - In the comparable job described in the same chapter, the headcount per operation and the
     crew per operation were the same, one man each, and the book says so in words.

### 12.3 My reading, with confidence

**Reading R1 (medium confidence, about 0.6).** "Number of Men" is the crew that works one motor
at that operation. "Time, Sec." is the elapsed time of that operation on one motor with that
crew. Neither column says how many motors are worked at once, so the number of positions per
operation is not printed. For op 59 this means:
- one man times one motor in 355 s;
- the timing bench held several such one-man places at once ("All men at this bench"; four
  men in the photo).

This is the only reading under which row 59 (1) and the p.122 caption (plural) agree without
a misprint. It also agrees with op 27 and op 70.

**Alternatives:**
- **R2 (about 0.25):** the men column is the headcount employed on the job, as p.117 words it
  literally.
  - Then op 59's "1" contradicts the caption's "All men at this bench ... they". So either the
    1 is a misprint, or the other men at the bench were doing other work. The caption gives no
    other work: its grinding is part of the timing.
  - Under R2, the column could not be used as a crew per motor at all.
- **R3 (about 0.15):** the time column is man-seconds per motor (labour), not elapsed time.
  - p.116 says "the time of performing the operation", which leans to elapsed time.
  - Op 27 (1 man 160 s, or 2 men 98 s) fits elapsed time with a crew more naturally. Under R3
    it would mean that adding a man cuts labour, which is possible but odd.

**The source cannot settle it.** No passage defines the men column, and the one gloss (p.117)
points the other way from the op 59 caption.

**Implication for the structure (not an input change):**
- Under R1, op 59 is the one operation in the list where the page itself shows more than one
  man, and so more than one motor, at the operation at once. "All men" gives a lower bound of
  2, from the page, and the photo shows 4 (low confidence).
- D211 C-M3 ("one work position per operation per line") is not supported by the page **for op
  59**.
- How many timing positions there were, and whether one bench served both lines, is not
  printed. It stays a gap. It must not be sized from any output.

### 12.4 Op 66

- **Printed**, S001 p.124 (leaf 147): "66. Hand transmission .................. ..   235".
- **No crew is printed.** The men column is "..", the same mark as op 70. Unlike op 70, no text
  gives a crew.
- `motor_B.json` already has workers = gap ("Men column printed '..'") and time 235 s, low
  confidence. That is correct as printed; no change.

### 12.5 Other operations whose printed men count is ambiguous

| Op | Printed (page image) | Why ambiguous |
|---|---|---|
| 59 | "1" / 355 (p.124, leaf 147) | Caption p.122: "All men at this bench" (plural). Crew per motor or headcount? Positions not printed |
| 66 | ".." / 235 (p.124) | No crew printed and no text crew. "Hand" may mean handing the transmission onto the motor (C-M9) |
| 70 | ".." / 25 (p.124) | Column blank; text "One man will take care of two lines". The JSON's 0.5 per line is derived. **Correction:** the section 3 table had "1 for 2 lines" in the men cell; it now shows the printed "..", with the text crew beside it |
| 27 | "1 ... 160 / or 2 ... 98" (p.119, leaf 142) | Two printed crews. Which one was in use in May 1914 is not stated |
| 15 | "Put in valves in motor while other one grinds valves" / 1 / 71 (p.118, leaf 141) | "other one" is a second man, or a second motor, grinding valves. If it is a man, his grinding has no row of its own, and the station holds 2 men with 1 printed |
| 19 1/2 | "1" / 1 (p.118) | Off-line water test, "Made outside of the line". The 1 s with 1 man is implausible as elapsed time (C-M13) |
| 14, 29-34 | 1 man each, 101-124 s (pp.118-119) | No text ambiguity. Same structural question as op 59: one man and one place, or several one-man places? The p.118 photograph "Operations 29 to 34, Inclusive—Beginning of Second Assembly Line; Placing the Crank Shafts" shows several men at the bench, which fits one man per operation but does not settle it. Unlike op 59, no caption says "all men" |

The other printed crews of 2, 3 or 4 (ops 1, 5, 10, 16, 17, 19, 35, 47, 49, 53, 58, 61, 71, 72,
75, 77, 78) are unambiguous as printed. Whether they are crews on one motor (R1) or headcounts
(R2) is the same column question as op 59.

### 12.6 Conflict for the chief architect

**C-M14, meaning of "Number of Men" (S001 pp.118-127).**
- p.117 glosses the column as "the number of men employed on each job" (headcount).
- p.122's op 59 caption speaks of plural men at the one-man timing bench, which fits only crew
  per motor (R1).
- Op 27 and op 70 also fit R1.
- **Proposal:** keep R1 (the current JSON reading). Record that C-M3's one position per
  operation is contradicted by the page for op 59, which had at least 2 men at once (4 in the
  photo). Treat the number of op 59 positions as a structure decision with that page-evidenced
  lower bound, never sized from an output.

### 12.7 Changes

- `sim/params/`: **none.** Op 59 (1 man, 355 s), op 66 (".." / 235) and op 70 (".." / 25, 0.5
  derived) match the page images.
- `docs/research/slice3_inputs.md` section 3 table: the op 70 men cell now shows the printed ".."
  (text crew in brackets).

**Hygiene:**
- Leaf 139 (p.116) and leaf 150 (p.127) also print output figures. None was copied.
- p.127's plant-capacity sentence was skipped.
- No chassis figure appears in this section.

**Rights:** S001 (1915) is public domain. Renders stayed in the session scratchpad; none were
added to the repository.
