# Magneto line, State B (April 1914): what the sources say about the work content, the pitch and the chain

Historian run, 2026-12-11 (Opus 5.5). Source check only. No file under `sim/params/`, `sim/scenarios/`
or `docs/decisions.md` was edited, and no simulation was run.

**Blindness.** Not read: `eval_private/`, `scorer/targets*`, `docs/research/kpi_evidence_*.md`,
the score columns of `docs/qa/round-*.md`. S001 prints output figures on the same pages as the
crew and speed sentences (pp.112, 114-115). They were in view on the page images. **None of them
is used below, none is quoted, and no input is sized, ranked or chosen by its effect on any
output.** Where this note gives a "ceiling", it is input arithmetic only (speed ÷ pitch), as in
`magneto_B_input_audit.md` §5.

**Photographs.** I did **not** open the July 1914 Engineering Magazine plates (they are not held
locally: `docs/reference/periodicals/engineering-magazine/raw/` holds only v.47 seq 743-753, the
August 1914 chassis pages). I also did **not** open S001 leaves 132-133 (pp.109-110), which carry
the same three photographs; captions are taken from the image-verified quotes already in
`sim/params/magneto_B.json` and from the OCR. Every statement below about what those photographs
show is taken from earlier notes (`magneto_inputs_review.md` §3, `magneto_B_station_extent.md` §3,
`magneto_layout_evidence.md`), and is marked as such.

**Read in this run.** `CLAUDE.md`; `docs/decisions.md` D001, D013, D019, D022, D023, D024 item 4,
D037; `docs/sources.md` (all); `docs/interfaces/params_schema.md`;
`docs/research/magneto_B_input_audit.md`, `magneto_B_station_extent.md`,
`protocol_em_july1914_photos.md`, `magneto_estimates.md`, `magneto_inputs_review.md`, `magneto.md`
§1-5, `periodicals.md` §(i)-(vii); `sim/params/magneto_B.json` (all params and operations);
`world/src/photo1914.params.json` (`orthochromaticResponse`). S001 page images, re-read in this run
(rendered at 150 dpi from `docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`): leaves 125
(p.102), 131 (p.108), 134 (p.111), 135 (p.112), 137 (p.114), 147 (p.124), 163 (p.140), 212 (p.189).
S001 OCR: leaves 124-140, 157-163, 211-212, 300-302, 307-308, and a search of the whole OCR for
magneto, fly-wheel, brace, wrench, screw-driver, nut-runner and "by machine". American Machinist
v.39 OCR, leaves 316-321 (Colvin, 21 Aug 1913); v.40 and v.41 OCR searched for "magneto" (no
Ford flywheel-magneto assembly passage). Ford 1922 (S120) ch. V, Project Gutenberg plain text,
read through a web fetch (section 2.2).

## 0. Answer in brief

1. **No State B element time was observed on the 1914 line, or on any Ford line.** All 14 station
   times (380.1 s) are MTM-1 normal times (S133, checked against S149), built on a method that was
   reconstructed from the 1913 slide-line photograph (S107), the 1925 Ford service manual (S130)
   and S001's 1914 tapping data for the flywheel. The only 1914 observation that enters any station
   is the choice of run-down tool (a geared hand driver, read from one dark 1914 halftone, low).
   The 1914 table differs from the 1913 one in method only: tool, no push, both sides, walk and
   tool pick-ups. Section 1.
2. **S001 says nothing about the 1914 magneto operations.** It names the changes from 1913 to 1914
   as: a line 8 in higher (35 in), a chain drive, gray-iron and angle-bar construction, a force
   "improved by substitutions and experience", 18 and then 14 men, and the chain "hurrying the slow
   men". It gives no operation list, no operation time, no tool, no fixture, no parts presentation
   and no inspection step for the magneto line, and it says why: "The fly-wheel-magneto-assembling
   story will not be told in full at this time" (p.112). Section 2.
3. **Three same-plant facts of 1914 bear on the method.** They were not used in the tables:
   (a) in the same assembling department in 1914, small screws were turned in **with a hand brace**
   and tightened as a **separate operation** with a wrench (S001 p.108, piston-and-rod job,
   image-verified); (b) Ford 1922 states the general rule "The man who puts in a bolt does not put
   on the nut; the man who puts on the nut does not tighten it" (S120, chassis context); (c) "All
   the Ford chain-driven lines use the chain and sprockets of the Link Belt Engineering Company"
   (S001 p.189 caption, image-verified). (a) conflicts with the geared-driver estimate. (a) and (b)
   support a separate tightening pass, which the table has. Section 2.
4. **Pitch.** No source states the spacing of flywheels on the chain, any carrier or dog, the
   number of units on the line, the line length, or the sides worked. The sourced lower bound is
   the flywheel outside diameter: 14.63 in (S311, 1927 drawing, medium for 1914). The 2 in added
   to reach 16.63 in is an estimate with no source; no carrier design is known. No source gives an
   upper bound. The speed-trial statements (S001 pp.114, 140) tie pitch to the longest station
   time, but both sides of that relation are unsourced, so it bounds neither. **16.63 in is
   firm only as "at least 14.63 in"; the +2 in is unsupported.** Section 3.
5. **Unsupported for 1914 as they stand (section 4):** all 14 station times as 1914 facts; the
   geared-driver tool and its 3:1 gearing; the on-line polarity and align check; the final
   inspection on the line; the re-presentation, return-walk and tool-pick-up overheads; the parts
   fetch from bins (a 1913 layout carried over); one man per station and the grouping; the pitch's
   +2 in. What the sources support in their place is mostly a **range or a gap**, not a value.
   No station time can be set from a 1914 source. Setting any of them from the line's output or
   labour figure would be target leakage. **All 14 stations are labelled `gap` as 1914 facts;**
   the MTM values remain declared estimates of a 1913-derived method.
6. **The Engineering Magazine plates (S106, July 1914, seq 581-583)** would settle, under the
   committed protocol, the carrier, the pitch (if at least 4 gaps are measurable), the tool in hand,
   the sides worked and the men in view. Their text is the same as S001's (HathiTrust OCR, earlier
   run). They cannot settle any operation time, the operation list or the grouping. Section 3.4.
7. **Photographic sources (section 5).** Mees, *The Photography of Colored Objects* (Eastman Kodak,
   3rd ed. 1919; 1st ed. 1909), states that the ordinary orthochromatic plate's sensitiveness is
   distributed "40 parts in the blue, one part in the green, and none in the red" (bands
   <500, 500-600, >600 nm). This **conflicts** with the lighting weights [0.06, 0.42, 0.52]
   (green 0.42). Anderson and Parrish 1981 was located and its bibliography verified, but the full
   text is paywalled and was not read: its use for skin reflectance by wavelength is unverified.

## 1. State B stations: every element time traced to its source

### 1.1 Element composites used in State B

All times are MTM-1 normal times (no allowance) from the D009 revision (`magneto_inputs_review.md`
§4, §9). TMU × 0.036 = s. "Step" = the evidence that the step existed; "time" = the evidence for
its duration. **In every row the time is an estimate (S133 values, checked on S149); no row was
timed at Ford.**

| Element | TMU (s) per unit | Evidence that the step existed: source, date, line | Evidence specific to the 1914 line | Confidence |
|---|---|---|---|---|
| `load` (35 lb wheel onto line) | 144.8 (5.21) | flywheel weight S001 p.277 (leaf 300, 1914); bare wheel at line start in S107 (1913 slide line) | none; who loaded is not stated | low |
| `magnet_set` (magnet, washer, start bolt 2 rev, parts from bins) | 151.1 (5.44) | S130 par.285 (1925 service); magnets in place in S107 (1913 slide line); magnets in trays in polarity order, S144 p.313 (Aug 1913, magneto dept.); bins under rail S107 (1913); 3/8-24 thread S001 pp.278-279 (1914 machining) | none (1914 parts presentation not described or visible) | low |
| `align_check` (polarity push, square magnets) | 121.0 (4.36) | S130 pars.283, 286 (1925 service) only | none. Against: S144 p.313 (1913) says the trays keep polarity order "until they are assembled on the flywheel" | low |
| `rundown_geared` (per fastener, geared driver 3:1, 10 rev) | 71.4 (2.57) | run-down step: screws standing unrun in S107 (1913); tapped holes S001 pp.278-279 | **tool only**: two men with box-headed vertical tools in S001 p.110 upper photo (1914 line; read by earlier runs, not by me); gearing 3:1 "assumed ... not measured" | low (tool), low (gearing) |
| `support` (spool under magnet end) | 55.3 (1.99) | S130 par.287 (1925); spools in S107 bins (1913); 16 per car S132, S134 | none | low |
| `clamp_screw` (clamp placed, brass screw started 2 rev, parts from bins) | 113.9 (4.10) | S130 par.287 (1925); standing screws in S107 (1913); No.14-24 tapped holes S001 p.278 (1914) | none | low |
| `tighten` (per fastener, separate pass) | 48.0 (1.73) | S130 par.287 "draw screws and bolts down tightly" (1925, in the same step); separate pass by analogy with S001 motor ops 61/62 (May 1914, p.124) and 77/78 (p.126) | none for the magneto line; same-department analogy S001 p.108 (1914, section 2.2) | low |
| `inspect` (visual and hand check) | 232.0 (8.35) | inference only; S001 names no magneto inspector (pp.109-115) | none | low |
| `unload` (about 47 lb to rack) | 138.9 (5.00) | racks of finished wheels at east end, S001 p.110 lower photo (1914; earlier runs) | racks only | low |
| `rotate` (re-presentation, 90°) | 27.5 (0.99) | inference; carrier unknown | none | low |
| tool pick-up | 30.3 (1.09) | inference | none | low |
| return walk (two side steps) | 38.8 (1.40) | inference for a chain line | none | low |

### 1.2 Stations (table `magneto.B.st01`-`st14`, both-sides baseline, recomputed in this run)

The recomputation from the composites reproduces every tabled value to ±0.05 s; sum 380.1 s.
"Source id" is the id on the table entry; the step sources are in 1.1.

| St | Elements (count × element, s) | s | Source id | Observed on (year, line) | Confidence |
|---|---|---|---|---|---|
| st01 | 1 load 5.21; 4 magnet_set 21.76; walk 1.40 | 28.4 | S133 (MTM-1) | none observed. Steps: 1913 slide line (S107), 1925 service (S130) | low |
| st02 | 4 magnet_set 21.76; walk 1.40 | 23.2 | S133 | same | low |
| st03 | 4 magnet_set 21.76; walk 1.40 | 23.2 | S133 | same | low |
| st04 | 4 magnet_set 21.76; walk 1.40 | 23.2 | S133 | same | low |
| st05 | 1 align_check 4.36; 8 rundown_geared 20.56; 2 rotate 1.98; 1 pick-up 1.09; walk 1.40 | 29.4 | S133 | align: 1925 service only. Run-down tool: 1914 photo (low). Times: none observed | low |
| st06 | 8 rundown_geared 20.56; 1 pick-up 1.09; walk 1.40 | 23.0 | S133 | tool 1914 photo (low); times none | low |
| st07 | 8 support 15.93; walk 1.40 | 17.3 | S133 | steps 1925 service, 1913 bins | low |
| st08 | 8 support 15.93; walk 1.40 | 17.3 | S133 | same | low |
| st09 | 8 clamp_screw 32.80; walk 1.40 | 34.2 | S133 | steps 1925 service, 1913 slide line (standing screws, bins) | low |
| st10 | 8 clamp_screw 32.80; walk 1.40 | 34.2 | S133 | same | low |
| st11 | 12 rundown_geared 30.84; 1 rotate 0.99; 1 pick-up 1.09; walk 1.40 | 34.3 | S133 | tool 1914 photo (low); times none | low |
| st12 | 4 rundown_geared 10.28; 8 tighten 13.82; 1 rotate 0.99; 2 pick-ups 2.18; walk 1.40 | 28.7 | S133 | tighten pass by analogy, May 1914 motor line | low |
| st13 | 16 tighten 27.65; 2 rotate 1.98; 1 pick-up 1.09; walk 1.40 | 32.1 | S133 | same | low |
| st14 | 8 tighten 13.82; 1 inspect 8.35; 1 unload 5.00; 2 rotate 1.98; 1 pick-up 1.09; walk 1.40 | 31.6 | S133 | inspect: inference; racks 1914 photo | low |

Share of the 380.1 s by element: magnet_set 87.0 s (22.9 %), rundown_geared 82.3 (21.6 %),
clamp_screw 65.6 (17.3 %), tighten 55.3 (14.5 %), support 31.9 (8.4 %), return walks 19.6
(5.2 %), inspect 8.4, rotations 7.9, pick-ups 7.6, load 5.2, unload 5.0, align 4.4.

**By year and line of observation:** 0 s observed on the 1914 line; 0 s observed at Ford in any
year. The method steps for 87 % of the content (magnets, clamps and screws, supports, run-downs)
are documented on the 1913 slide line (S107) and in 1925 service practice (S130). The 1914 line
contributes one categorical input, the run-down tool, at low confidence.

### 1.3 The longest stations named in the brief

- **st09, st10 (34.2 s)**: placing 8 clamps and finger-starting 8 brass screws each. 52 % of each
  `clamp_screw` is the two part fetches from bins with a handful of 4 at 20 in (a 1913 layout,
  S107). No source describes how clamps and screws were presented on the 1914 line.
- **st11 (34.3 s)**: 12 run-downs with the geared driver. 2.57 s per screw rests on the tool
  reading (low) and the 3:1 gearing (assumed) and 10 tool revolutions (from 24 tpi, S001, and an
  estimated 1/2 in engagement).
- **st13, st14 (32.1, 31.6 s)**: the separate tightening pass (16 and 8 fasteners) plus, on st14,
  the inspection (inference only) and unloading.

## 2. What the sources say changed between 1913 and 1914

### 2.1 S001 (Arnold and Faurote 1915), the magneto pages

All quotes read on the page images in this run unless marked OCR. S001 is US public domain.

| Topic | 1913 (slide line) | 1914 (chain line) | Source, printed page (leaf) |
|---|---|---|---|
| Division of operations | "placed in work with 29 men, splitting the one-man operations into 29 operations" | **not described.** The force fell from 18 to 14 men ("4 men were taken out of the line"); nothing says which operations were merged, moved or dropped | p.112 (135); pp.114-115 (137-138) |
| Why the story is short | "The fly-wheel-magneto-assembling story will not be told in full at this time." Of the magneto: "it is hoped that it may be fully described at a future date" (no later description found in S001) | | p.112 (135) |
| Line height | "this first Ford assembling rail-line was built 8 inches lower than it should have been" | "The correct height for the magneto assembling, three illustrations given herewith, is 35 inches above the floor for this job." Effect stated, no size: "A stooping posture very soon tires the workman, and greatly reduces his efficiency"; p.112 "any stoop being now well known to cause a marked reduction in the worker's output" | p.111 (134); p.112 (135) |
| Drive | sliding rails (by hand: inference) | "A new high line with chain-drive was installed for magneto assembling about March 1, 1914"; speeds 60 ("much too fast"), 18 ("much too slow"), 44 in/min "yet in use, though the foreman believes it could now be increased to advantage" | p.114 (137); p.140 (163) |
| What the chain did to the men | | "hurrying the slow men, holding the fast men back from pushing work on to those in advance, and acting as an all-round adjuster and equalizer" | p.114 (137) |
| The force | 29 men | "the magneto-assembling force had been improved by substitutions and experience, and 18 men were assembling"; later "As soon as the men became accustomed to the automatically moving assembly 4 men were taken out of the line" | p.114 (137) |
| Construction | pipe ("at this end the old pipe construction yet remains in place") | "gray-iron and angle-bar construction now adopted in the Ford assembling lines, and the bottom line of the driving chain" | captions p.109 (132), p.110 (133), from `magneto_B.json` (image-verified there; not re-opened, see blindness note) |
| Drive end | | "The chain is belt-driven to a worm shaft with worm gear on the outside (rear) end of sprocket shaft." | caption p.110 (133), from `magneto_B.json` |
| Tools | **not in the text** | **not in the text** | searched the whole OCR (brace, wrench, screw-driver, nut-runner, "by machine") |
| Fixtures | not in the text | not in the text | same search |
| Parts presented | not in the text (photo S107: troughs under the near rail) | not in the text (no resolvable view, per earlier runs) | |
| Inspection | not in the text | not in the text; no magneto inspector is named, while the piston bench on p.108 counts "inspector at one end of bench" | pp.108-115 (131-138) |
| Coil | not on this line (fitted at the motor line, ops 63-64, "Put on magneto coil" 1 man 51 s; "Wire coil and put in oil tube and clamp and gauge coil" 1 man 38 s, May 1914) | same | p.124 (147) |

**General statements of Ford practice in the same chapter (1914):**
- p.102 (leaf 125): "it is common Ford practice to drive the assembly in progress by means of a
  slow-moving chain, and if the components are perfectly to gauge, so that all operations can be
  performed in predetermined times, it is better to drive the assembly in progress at a fixed
  suitable speed by chain, at a uniform rate, than to move it on the ways by pushing." The same
  page: assemblies are carried "past successive stationary sources of component supply, and past
  successive groups of workmen".
- p.140 (leaf 163): "the moving-assembly speed is varied to suit exactly each individual assembling
  job. As each operation is performed while the work passes slowly across the station occupied by
  each assembler or assembling gang, the time of transit past this station must be sufficient for
  good work and no more." Note "assembler **or assembling gang**": a station need not be one man.
- p.189 (leaf 212), caption "Driven End of the Front-Axle Assembling Line": "In hand-work time is
  saved by dividing operations" (body text) and "The speed of each assembling line must be brought
  to suit exactly the work performed on it." Dated by its chapter (front axle), later in 1914 than
  the magneto pages; general, not magneto-specific.

**Reading of "substitutions".** "The force had been improved by substitutions and experience"
most naturally means men replaced by other men (the subject is the force). It could also be read
as substitutions of method or tool. The sentence does not say which. Confidence in the first
reading: medium. Either way, S001 attributes the 1913-1914 improvement to the men, the height and
the chain, not to a changed operation list.

**Times or counts for a 1914 magneto operation:** none in S001. The only 1914 counts are crew
(18, then 14 men), speed (44 in/min, third trial) and height (35 in).

### 2.2 Same-plant, same-year facts on method (not magneto, used as analogies only)

| Fact | Source | Date | Bears on |
|---|---|---|---|
| Piston-and-rod job, new style, "3 men on each side of bench and inspector at one end": "Operation 2. Place rod in piston, pass pin through rod and piston, with screw-driver turn pin to position to take screw, turn screw in with brace. Time 10 seconds. Operation 3. Tighten screw with open wrench, place cotter-pin ... Time 10 seconds." Old style op 5: "Turn in pinch-screw. Hand brace." | S001 p.108 (leaf 131), image | spring 1914 ("the late change", p.110, OCR only); same assembling department as the magneto line (p.111) | (i) the **hand brace** was the 1914 tool for running in small screws in this department; (ii) running in and tightening were **separate operations**; (iii) the inspector was counted in the crew |
| Field (coil) assembly in the magneto department: "the nuts screwed on by means of the bit-brace nut wrenches" | S144 p.314 (OCR; Fig. 8 shows two braces) | Aug 1913 | bit braces were the magneto department's nut-running tool in 1913 |
| Motor line, May 1914: op 60 "Drive studs by machine—6 studs", 1 man 45 s; op 61 "... drive 15 bolts", 2 men 48 s; op 62 "Tighten 15 cylinder-head bolts and put in 4 bogus plugs", 1 man 45 s | S001 p.124 (leaf 147), image | May 1914 | a power stud driver existed on the motor line; drive and tighten were separate operations. Per-fastener shop times there are equal to or slower than the MTM elements (`magneto_inputs_review.md` §6; not re-derived) |
| Ford: "The man who places a part does not fasten it--the part may not be fully in place until after several operations later. The man who puts in a bolt does not put on the nut; the man who puts on the nut does not tighten it." | S120 ch. V (Gutenberg #7213 plain text, read 2026-12-11 through a web-fetch summary, not a page image) | written 1922, describing the chassis line | division of fastening into place / start / tighten as Ford practice |
| Ford on the magneto: the one-man job "spread into twenty-nine operations"; the line raised eight inches "this was in 1914"; then "Further experimenting with the speed that the work should move at" | S120 ch. V (same read) | 1922 memoir | names height and speed as the 1914 changes; no operation change named |
| Front-axle line: "All the Ford chain-driven lines use the chain and sprockets of the Link Belt Engineering Company, Chicago." | S001 p.189 (leaf 212) caption, image | front-axle chapter, after the magneto pages (exact month not established) | chain type (section 3) |
| Later mechanisation: a 16-spindle screw driver and an 8-spindle bolt driver for the flywheel | S157 Ford News 1922 | **1922** | shows the magneto fasteners were later power-driven; **no evidence that this existed in 1914** |

**Conflict (tool), both readings:**
- *Geared hand driver* (current `magneto.B.tool.rundown`): two men hold vertical tools with
  box-shaped gear cases in S001 p.110 upper photo (1914; read by earlier runs, low); a geared hand
  driver stands on a flywheel in S107 (1913), next to two bit braces in hand.
- *Hand brace*: the only 1914 text on small-screw running in the same department names the brace
  (S001 p.108, image-verified); the 1913 magneto department used "bit-brace nut wrenches" (S144);
  S107 (1913) shows two braces in hand.
- Neither is decisive for the 1914 magneto line. The protocol item (d) on the July 1914 plates is
  the committed way to decide. Not decided here, and not by effect.

**Conflict (tightening pass), both readings:** S130 (1925) puts running down and drawing tight in
one step (par.287). S001 p.108 (1914, same department), S001 pp.124, 126 (May 1914 motor line)
and S120 (Ford's stated practice) all separate running in from tightening. The 1914 sources
support the separate pass that the table already has (analogy, confidence low-medium).

### 2.3 Engineering Magazine (S106) and other ledger entries

- S106, July 1914 (pp.517-523 and p.507 headnote, HathiTrust OCR read in an earlier run,
  `periodicals.md` §(iv), §(vii)): the text is S001's text. The headnote gives a 1914 magneto
  labour figure that differs from S001's; that is an output conflict already logged there and is
  not used here. No operation, tool, time or spacing for the magneto line beyond S001.
- S106, Aug 1914 p.679 (= S001 p.140): the speed sentences.
- American Machinist 1913 (S144): magnet and coil making only; no assembly-line description.
  American Machinist 1914 (v.40, v.41, local OCR): no Ford flywheel-magneto assembly passage
  (searched "magneto" in both volumes in this run).
- S130, S131, S132, S152 (service and repair texts 1914-1925): the assembly steps, not factory
  times. S151 (parts lists): no lock wire from January 1913. S136: thicker magnets only from
  4 Sep 1914 (after State B).
- Hounshell 1984 (S014, copyrighted): restates S001's crew figures; no operation-level 1914 data
  known to the project (not re-read).

## 3. Pitch, carriers, chain speed, units on the line, length, sides

### 3.1 Every statement found

| Item | Statement | Source (leaf) | Date | Confidence |
|---|---|---|---|---|
| Chain speed | 44 in/min, third trial; 60 too fast; 18 too slow; "yet in use"; foreman thinks it "could now be increased to advantage" | S001 p.114 (137), p.140 (163), images | trials after about 1 Mar 1914; still in use about 8 May 1914 | high (value) |
| Speed criterion | "the time of transit past this station must be sufficient for good work and no more" | S001 p.140 (163) | 1914 | high (wording) |
| Chain fixed speed preferred if work "perfectly to gauge, so that all operations can be performed in predetermined times" | S001 p.102 (125) | 1914 | high (wording) |
| Chain strand | "the bottom line of the driving chain" (return strand below the work) | S001 p.110 caption (133), via `magneto_B.json` | spring 1914 | high (wording) |
| Drive | belt to worm shaft, worm gear on the outside (rear) end of the sprocket shaft, east end | S001 p.110 caption (133), via `magneto_B.json` | spring 1914 | high |
| Chain maker | "All the Ford chain-driven lines use the chain and sprockets of the Link Belt Engineering Company, Chicago." | S001 p.189 caption (212), image | front-axle chapter, 1914 (month not established) | medium for the magneto line (general statement) |
| Flywheel OD | 14.625-14.635 in finish | S311 (1927 drawing) | 1927 part; medium for 1914 | medium |
| Wheel on the 1913 slide | flat, face up, touching or nearly touching (no fixed pitch) | S107, R108 (photos, earlier runs) | 1913 | medium |
| Wheel on the 1914 chain | lies flat? carrier? spacing? | **not stated; not resolvable on the S001 halftones** (earlier runs at 600 dpi) | | gap |
| Units on the line | **not found** | searched S001 pp.102-115, 136-140; S106 v.47 OCR (earlier run); AM 1913-1914 | | gap |
| Line length | **not found** | same | | gap |
| Sides worked | **not in any text**; photographs read by earlier runs show men on both sides (D022) | S001 pp.109-110 photos (not opened by me) | spring 1914 | low |
| Stations | "each assembler or assembling gang" (general) | S001 p.140 (163) | 1914 | general only |

### 3.2 What range of pitch the evidence allows

- **Lower bound, sourced:** the outside diameter, 14.63 in (range 14.5-16 in per D023). That is
  the spacing of wheels that touch, as on the 1913 slide. It is reached if the chain carries or
  pushes the wheels without anything between them (for example, a dog under the rim or a pin in
  the hub bore, or wheels resting on the chain and loaded touching). No source excludes or
  supports any of these.
- **The +2 in for a pusher lug** (16.63 in): an estimate with no source. No carrier design is
  described or visible. With Link-Belt chain (S001 p.189), attachments would sit at a multiple of
  the chain's link pitch; the link pitch is not stated, so this does not narrow the value.
- **Upper bound:** none in the sources. 33.26 in (every other dog) in the table's range is a
  construct, not a source.
- **The speed-trial relation** p < t_max(s) ≤ 1.364 p (audit §5; D019 item 3) needs the longest
  station time, which is itself unsourced (section 1). It therefore cannot fix the pitch, and the
  pitch cannot fix the times. Using it to move either would only move one estimate against another.
- **Firmness of 16.63 in:** firm as "not below 14.63 in" (medium, through D023). The increment
  above that is unsupported (low). Input arithmetic only: at 44 in/min the chain presents one
  position every 19.95 s at 14.63 in, 22.68 s at 16.63 in, 45.35 s at 33.26 in. That is
  1,443.6, 1,270.0 and 635.0 positions per 8 h. No output figure is used to choose among these.

### 3.3 Sides, units on the line, length

No text. The sides baseline (D022) rests on the plates as read by earlier runs. Line length
60 ft, zone 36 in and zone pitch 47 in are estimates (`magneto_B_station_extent.md`). Nothing in
this run changes them.

### 3.4 What the July 1914 Engineering Magazine plates (S106, `mdp.39015011400986`, seq 581-583) would settle

Not held; automated access blocked; not attempted in this run. They are the original printing of
the three S001 p.109-110 photographs. The text pages of the same article (HathiTrust OCR, earlier
run) match S001, so **only the pictures can add anything.** Under `protocol_em_july1914_photos.md`:

| Question | Protocol item | Would settle if | Cannot settle |
|---|---|---|---|
| Carrier: dog, lug, hub pin, cradle or none; wheel flat or on edge; chain above or below | (c), (e) | the chain and wheel edges resolve at the better screen | |
| Pitch | (b) | at least 4 gaps are measurable, M1 and M2 agree | pitch if the wheels are occluded or irregular ("no fixed pitch" is also an outcome) |
| Run-down tool in hand: geared driver, brace, power | (d) | at least 2 tools are classified and agree | which tool every station used |
| Sides worked | (a) | W men are visible on both sides at 2 positions in 2 plates | which station stood on which side |
| Men in view against 18 or 14 | (f) | the view count exceeds 14 working men (dates the plate to the 18-man period) | the date of the change from 18 to 14 |
| Parts presentation (bins, trays at the line) | not a protocol item; may be added as an observation | | the fetch method or handful size |
| Operation content, element times, station grouping, one man per station | none | | **all of these: no photograph can give a 1914 operation time** |

## 4. Conclusions: inputs unsupported for 1914 and what the sources support instead

"Unsupported" = no 1914 source; the value is a declared estimate built from the 1913 method, 1925
service practice or an inference. Nothing below proposes a new number for a station time.

| Input (id) | Now | Status for 1914 | What the sources support instead | Source, confidence |
|---|---|---|---|---|
| `magneto.B.st01`-`st14` time_s | 380.1 s total, MTM-1 | **gap** as a 1914 fact (all 14). Kept as an estimate only, of a 1913-derived method | No 1914 operation time or operation list exists (S001 p.112: story "not told in full"). Same-plant 1914 shop times for fastening (S001 pp.108, 124) are equal to or slower than the MTM elements, so they do **not** support shorter times. Backing a time out of the line's output or labour figure would be target leakage and is not done | S001 pp.112, 108, 124; S133/S149 |
| `magneto.B.tool.rundown` = geared hand driver, 3:1 | estimate (photo) | unsupported as a firm 1914 fact; conflicting evidence | either a geared hand driver (1914 photo, low) or a hand brace (S001 p.108 1914 same department, image; S144 1913 magneto department). Gearing: no source. No power driver for magneto fasteners before the 1922 machines (S157) | S001 p.110 photo / p.108; S144; S157. Low either way. Decide by protocol item (d) |
| Separate tightening pass (ops 21-24 within st12-st14) | estimate by analogy | **supported by analogy** (better than before) | separate running in and tightening is documented 1914 Ford practice in the same department (S001 p.108), on the motor line (p.124) and as Ford's stated rule (S120) | low-medium |
| `align_check` in st05 (op06) | 1925 service practice | unsupported for 1913 and 1914 | no 1913/14 source for an on-line polarity check; the 1913 trays keep polarity order until assembly (S144 p.313) | S130 vs S144; low. Already P5 of the audit |
| Final inspection in st14 (op28) | inference | unsupported | S001 names no magneto inspector; where an inspector existed in 1914 (piston bench) he was counted in the crew (S001 p.108) | inference only |
| Re-presentations, return walk, tool pick-ups | inference | unsupported | carrier unknown (section 3); nothing on walking or tool handling | gap |
| Parts fetch (handful of 4 from bins at 20 in; inside magnet_set, support, clamp_screw) | 1913 bins carried over | unsupported for 1914 | 1914 general practice only: components supplied from "successive stationary sources of component supply" (S001 p.102). Magnets in trays (S144, 1913) | low |
| `magneto.B.stations.count` 14, one man each; `grouping_14` | estimate; minimax rule | unsupported | S001 gives the crew count only; p.140 allows "assembler or assembling gang" per station | gap |
| `magneto.B.work.pitch` 16.63 in | OD + 2 in | lower bound supported; +2 in unsupported | ≥ 14.63 in (medium); no upper bound; carrier unknown; Link-Belt chain (general) | S311, S001 p.189; low above the bound |
| `magneto.B.incomplete.follow_tolerance` 16.63 in | derived from pitch | follows the pitch | same as pitch | low |
| `magneto.B.conveyor.speed` 44 in/min | sourced | **supported** | unchanged | S001 pp.114, 140; high |
| `magneto.B.line.height` 35 in | sourced | **supported** | unchanged | S001 p.111; high |
| `magneto.B.crew.total` 14 | sourced | **supported** (count); date medium | unchanged | S001 pp.114-115 |
| Line length, zone length, zone pitch, sides | estimates | no text; earlier photo readings only | unchanged | low |

**What remains a gap, with no source found:** the 1914 operation list and its split over 14 men;
any 1914 magneto operation time; the carrier and pitch; the tool with confidence above low; parts
presentation on the 1914 line; whether an inspector worked on the line; the date of the change
from 18 to 14 men; units on the line; line length.

**Structural note (for the chief architect, no choice made).** Section 2 shows that every 1914
source names the men, the height and the chain as the causes of the 1914 gain, and none names a
changed operation. The table, by design, keeps those mechanisms out of the times (D019 item 2).
The sources therefore support neither a shorter 1914 element set nor a sized performance factor.
Nothing found in this run changes D019's position. The only new evidence moves the tool reading
towards the brace (which would lengthen run-downs) and supports the tightening pass. I state this
because it bears on a target; it was not looked for to that end, and no value is proposed from it.

## 5. Sources for the "1914 photo" response weights

`world/src/photo1914.params.json`, `orthochromaticResponse.weights_linearRGB` = [0.06, 0.42, 0.52],
reasoning "Projected onto the sRGB primaries ... almost nothing for R ..., a moderate share for G
and the largest share for B", no source id.

### 5.1 Plate spectral sensitivity: Mees (S161)

Read: archive.org `photographyofcol00east` (Eastman Kodak Co., *The Photography of Colored
Objects*, Third Edition, Rochester 1919; preface: "First Edition 1909", "Reprinted 1913", first
edition "written by Doctor C. E. K. Mees"). The OCR text was read through a web-fetch summary
(two requests), not on the page images. Short quotes, approximately ch. II, pp.20-21:
- ordinary plate: "the maximum of sensitiveness of an ordinary plate is in the violet"; it
  "perceives objects only by the blue and violet light which they reflect";
- orthochromatic (erythrosine) plate: "sensitive to the yellow-green, besides being sensitive to
  the blue and violet"; "an enormous excess of sensitiveness in the blue and violet", "very little
  sensitiveness indeed to the blue-green, a small maximum of sensitiveness in the yellow-green, and
  an absence of sensitiveness to the red";
- the ratio: taking "the blue to include the whole spectrum up to 5,000, the green to be the
  spectrum from 5,000 to 6,000, and the red from 6,000 upwards", "the sensitiveness of the ordinary
  orthochromatic plate is distributed in the ratio of 40 parts in the blue, one part in the green,
  and none in the red", on the stated assumption "that the eye sees the three parts of the spectrum
  as of equal intensity";
- figures: Fig. 11 (sensitiveness curves of panchromatic, orthochromatic and ordinary plates),
  Figs. 14, 16, 24 (spectra on the plates). Not seen.

What it supports: the band shape (UV-violet peak, a gap in the blue-green, a small yellow-green
band, nothing in the red) and a band ratio of about 40 : 1 : 0 (blue : green : red) for an
unfiltered ordinary orthochromatic plate. As band weights normalised to 1 that is about
[0.00, 0.02, 0.98] (R, G, B). It does **not** give wavelength limits in numbers (none found in the
part read), and it is the 1919 text; whether the 1909 edition carries the same sentence was not
checked.

**Conflict for the lighting owner and the chief architect (both readings, not resolved):**
- Reading 1 (S161 at face value): an ordinary orthochromatic plate without a filter has almost no
  green response. Weights near [0.00, 0.02, 0.98].
- Reading 2 (the committed weights): green 0.42. This could hold for an orthochromatic plate
  **with a yellow filter**, which Mees discusses as the correction, or for a different emulsion.
  No source in the ledger says that the S001 or NARA photographers used a filter, which plate they
  used, or whether flash (magnesium, rich in blue and UV) lit the interiors.
- A linear-sRGB projection also depends on how a rendered RGB triple maps to spectra; that is a
  modelling choice, not in any source.
Confidence that the weights as committed are supported by a period source: none found.

Rights: US publication 1919 (and 1909, 1913): public domain in the US. C. E. K. Mees died 1960,
so in the UK and EU the text is in copyright until the end of 2030; cite and quote briefly only.
The archive.org scan carries no licence of its own.

### 5.2 Skin reflectance by wavelength: Anderson and Parrish 1981 (S162)

Located and verified as a citation only: Anderson, R. R. and Parrish, J. A., "The optics of human
skin", *Journal of Investigative Dermatology* 77(1):13-19, 1981, doi 10.1111/1523-1747.ep12479191,
PMID 7252245 (Europe PMC record: not open access, "Subscription required"). The publisher page
(sciencedirect.com) returned HTTP 403 to automated access; I stopped there. The abstract (Europe
PMC) describes a review of optical transfer into skin, epidermal chromophores and a Kubelka-Munk
model of the dermis; it does not state reflectance values. **Whether the paper gives a reflectance
spectrum of light skin, and its values, was not verified in this run.** It must not be cited for a
number until the text is read. Rights: copyrighted (Society for Investigative Dermatology /
Elsevier); cite and paraphrase only.

A University of Waterloo technical report that reviews skin optics (`cs.uwaterloo.ca`, report
CS-2004-01) was fetched to look for a summary. The fetch tool returned the PDF unreadable and saved
a binary copy outside the repository, under the session's tool-results folder. I did not open that
file and used nothing from it. Not a ledger entry.

What the lighting reasoning needs from a skin source is qualitative: light skin reflects less in
the blue than in the red, so a blue-sensitive plate prints it darker than the eye sees it. No
source in the ledger supports that yet with numbers.

## 6. Conflicts found (both readings, for D-entries)

1. **Run-down tool, 1914** (section 2.2): geared hand driver (S001 p.110 photo, low) against hand
   brace (S001 p.108 text 1914, same department; S144 1913). Protocol item (d) decides.
2. **Tightening as a separate operation** (section 2.2): S130 1925 (one step) against S001
   pp.108, 124 and S120 (separate). The 1914 evidence favours separate (current table).
3. **"Substitutions"** (section 2.1): men replaced (medium) against methods or tools replaced (low).
4. **Plate response weights** (section 5.1): S161's 40 : 1 : 0 against the committed
   [0.06, 0.42, 0.52].
5. Known, not new: the 1914 magneto labour figure in the S106 July headnote differs from S001's
   (output; `periodicals.md`); not used.

## 7. Not done or not verified

- The July 1914 plates were not opened (not held). S001 leaves 132-133 were not opened by me.
- S001 p.126 (motor ops 77/78) and p.278 (tap data) were not re-read on the image in this run.
  Their wording is from `magneto_inputs_review.md`.
- S120 was read through a web-fetch summary of the Gutenberg plain text, not a page image of the
  1922 printing.
- S161 was read through a web-fetch summary of the archive.org OCR; Fig. 11 and the 1909 first
  edition were not seen. The second half of the OCR (after character 100,000) was not read.
- S162's text was not read (paywall, HTTP 403).
- Hounshell (S014) and Nevins (S015) were not consulted.
- No simulation, scorer or KPI file was run or read.

## Rights summary

S001 (1915), S106 (1914), S120 (1922), S144 (1913), S157 (1922): US public domain; short quotes.
S130 (1925), S151: public domain. S133 card values: copyrighted card, numbers as facts. S161: US
public domain (1909/1919); UK/EU copyright to 2030; short quotes only. S162: copyrighted, not read,
cited only. No image was copied or saved into the repository.
