# Magneto line layout evidence: State A man spacing, State B sides, flywheel diameter

Historian, 2026-12-10 (Opus 5.5). Input for rulings by the chief architect, in the manner of D018.

Blindness statement:
- I did not read `scorer/targets*`, `eval_private/` or the per-KPI target columns of any QA round.
- I did not run the simulation or the scorer.
- No output figure is used below.
- Nothing in `sim/params/`, `world/layout/` or `world/cameras/` was changed.

The only executed code is the committed camera solver (`world/cameras/tools/solve_camera.mjs`), imported read-only by throw-away scripts in the session scratchpad. Section 6 gives the inputs needed to repeat every number.

Conventions:
- Plant frame in feet (X east, Y north, Z up). The State A line axis is Y 151.5 and runs from X 530.
- "Plate px" are pixels of the camera file's crop. For R001 that is the full 3916 x 2826 NARA scan.

---

## 1. State A (1913): spacing of the men

### 1.1 What the plates measure

**Method.**
1. Re-solve the operative variant of each correspondence file with the committed solver. This gives the pose and its covariance, scaled by max(variance factor, 1).
2. Back-project each head centre onto a vertical plane of constant Y (the "head plane"). The intersection gives X and the head height Z. Z checks that the head plane is plausible.
3. Propagate the pose uncertainty by 4,000 Monte Carlo draws from the covariance.
4. Run a second set of draws that also gives each man an independent depth scatter (sd 0.4 ft, the stagger seen in R001 and D015) and a head-reading error (sd 6 to 20 px).

**Why depth matters.** Both cameras look along the line at 22 to 27 degrees. A head's assumed depth therefore moves its X by 2.5 to 4 times the depth error. Head spacing is only as good as the head-plane assumption. I report three planes:
- Y 152.3: heads over the far rail;
- Y 152.8: the pass-2 plane;
- Y 153.5: upright, standing back.

**R108** (S001 p.19, leaf 40). Pose: X 525.14 ± 0.99, Y 146.76 ± 0.12, Z 4.31 ± 0.11, yaw 22.7 ± 1.5 deg, f 797 ± 32 px.
- Heads used (plate px):
  - (260, 265): first man, moustache, facing the camera;
  - (360, 260): cap, looking down;
  - (415, 255): cap, behind the second man's shoulder;
  - (465, 290): at the vertical spindle tool;
  - (525, 270): fifth man.
- Measurable men: **5 (4 intervals)**.
- A possible sixth figure, dark and partly hidden, at about u 495-500 between the fourth and fifth. Low confidence; not used.
- Two faint figures at about u 646 and 716 are on rays almost parallel to the line. They back-project 50 ft or more away. **Not measurable.**

| Head plane Y | Gap 1-2 (ft) | Gap 2-3 | Gap 3-4 | Gap 4-5 | Mean of gaps 1-3, in |
|---|---|---|---|---|---|
| 152.3 | 3.13 | 2.60 | 3.34 | 6.25 | 37 |
| **152.8** | **3.42 ± 0.26** | **2.83 ± 0.28** | **3.64 ± 0.44** | **6.82 ± 1.13** | **40 ± 4 (camera); ± 8 with stagger** |
| 153.8 | 3.98 | 3.30 | 4.25 | 7.94 | 46 |
| 152.8, rail edge read as the edge pipe (`alt_edge_pipe`) | 2.94 | 2.43 | 3.13 | 5.86 | 34 |

- Head heights Z come out at 4.4 to 4.7 ft for men 1-3 and 5, and 3.9 ft for man 4. These are plausible for men stooping over a 27 in rail, so the head plane is not contradicted.
- The pass-2 figures (§7.5 item 1: 2.8 to 3.6 ft, mean 3.3 ft) are reproduced.

**R001** (NARA 1633486 = S107).
- Main row, heads used (full-res px), M-numbers as in `magneto_A_layout_review.md`:
  - M1 knitted cap (1582, 1150);
  - M2 waistcoat (2430, 660);
  - M3 badge (2590, 650);
  - M4 dark cap, bent (2840, 640);
  - M5 brace (2990, 640);
  - M6 moustache (3080, 580);
  - M7 (3180, 610);
  - M8 (3260, 620).
- Measurable: **8 heads**. Beyond M8 the heads merge.
- M1 stands about 5 ft before M2 in every variant. He reaches across at the start of the line, so the mean below uses M2 to M8 (6 intervals).

| R001 variant | Pose note | Mean M2-M8 at Y 152.3 / **152.8** / 153.5 | 1 sigma camera / with stagger |
|---|---|---|---|
| operative (OD 16 in, hfov 40.5) | f ± 555 px, X ± 0.8 ft | 21 / **23** / 26 in | ± 2 in / ± 5 in |
| hfov51 (f fixed) | | 18 / **20** / 22 in | ± 1 in / ± 4 in |
| diameter_free (OD fitted 19.8 in) | | 23 / **25** / 27 in | ± 1 in / ± 4 in |

Individual R001 gaps at Y 152.8 (operative): 1.43, 2.78, 2.11, 1.45, 1.88 and 1.72 ft.

**Focal-length-independent check (unchanged from D015).** Hands and tools on wheels give 1.4 flywheel pitches per man (range 1.2 to 1.6), which is 22 to 23 in at OD 16. The head method above agrees with it.

**Result.**
- R001's visible heads are about **20 to 26 in** apart.
- R108's visible heads are about **34 to 46 in** apart (about 40 in on the pass-2 plane).
- The ratio is about 1.75 (1.5 to 2.1).
- The R108 gaps (3.4, 2.8, 3.6, 6.8 ft) are close to 2, 2, 2 and 4 times about 1.75 ft. That is what one would see if R108 shows about every second man and the others are hidden behind them. Suggestive only: ± 10 % from the head plane alone.

**Why hidden men are possible in R108.**
- The lens is at the men's eye level: horizon at v 273, heads at v 255 to 290.
- It looks along the line at about 22 degrees.
- A man standing a forearm further back, or bent low, falls behind the shoulder of the man nearer the camera.
- R001 shows exactly that stagger: M3 stands back with his arm past M2's shoulder; M4 and M5 are bent low.
- Not proven: no partly hidden head can be pointed to with confidence in R108's halftone, except the possible figure at u 495-500.

**Pass-2 identification (`magneto_A_layout_review.md` Q2): R108's first man is R001's M6.** This rests on a moustache and is weak. It does not affect spacing.

The R108 along-line position remains fixed only by the first-man prior and the column check. The column check allows a shift by one valley-line pitch (19.85 ft) as well.

### 1.2 What the texts say (every item dated; searched S001 pp.102-115 and 136-140 on the OCR, pp.19, 109, 110 captions on the page images)

| # | Fact | Source, page (leaf) | Exact words | Applies to | Confidence |
|---|---|---|---|---|---|
| A1 | Men at the start: 29, one operation each | S001 p.112 (135), OCR, verified earlier in the tables | "When the moving-assembly line was placed in work with 29 men, splitting the one-man operations into 29 operations," | about 1 Apr / 1 May 1913 | medium (date gap to Sept 1913) |
| A2 | Men at the new high line: 18 | S001 p.114 (137) | "18 men were assembling" | about 1 Mar 1914 | high |
| A3 | Crew between: not stated | S001 pp.112-114 | (nothing between spring 1913 and March 1914) | Sept 1913 | gap |
| A4 | Men work in groups ("teams"), not stated as evenly spaced | S001 p.19 caption (40), **read on the page image in this run** | "Assembling the Flywheel Magneto. A Characteristic Example of Team Work" / "The work is moving toward the back of the picture, approaching completion by successive operations as it passes from team to team" | undated, 1913 hardware | high on the words; what "team" means is open |
| A5 | General principle: groups of workmen | S001 p.102 (125), page image (D015) | "past successive groups of workmen who fix the various components to the principal component" | 1914 text | medium for this line |
| A6 | Line height | S001 p.111 (134) | "built 8 inches lower than it should have been. The correct height ... is 35 inches" | 1913 line | medium (27 in derived) |
| A7 | Construction; the 1914 line was built on the old site | S001 p.109 caption (132) | "This is the first of the Ford sliding assembly lines, and at this end the old pipe construction yet remains in place." | spring 1914 | high |
| A8 | One line, singular | S001 p.112 (135); p.136 (159) | "The first fly-wheel magneto moving assembling line was installed"; "the first sliding assembling line, used for assembling the Ford fly-wheel magneto" | 1913 | high on the words |
| A9 | Ford's own account: one line, raised in 1914 | S120, ch. V (via `d001_evidence.md` row X1) | "twenty-nine operations"; "Then we raised the height of the line eight inches—this was in 1914" | 1913-14 | high (transcription), medium (memoir) |
| A10 | By late 1914, one combined line | S001 p.285 (308), OCR only | "The magneto and transmission are assembled on a line located at a considerable distance south of the two motor-assembling lines." | late 1914 (post-B) | medium |
| A11 | Line length, bench or rail length, man spacing, sides worked | none | **not found**. Searched: S001 pp.102-115 and pp.136-140 on the OCR; pp.19, 109 and 110 on the page images; S144 (AM 21 Aug 1913, silent on the line per `periodicals.md` (vii)); S154 (AM 28 Aug 1913 p.351, page image); S120 (via `d001_evidence.md`); the four American Machinist volume text dumps on disk (grep "flywheel" with inch, diameter, apart, center: no Ford hit). No plan shows the line: the Feb 1914 ground plan has no magneto label (`magneto_location.md` §1.2). | | |
| A12 | Secondary only | S101 (Assembly Magazine 2003, copyrighted, paraphrase) | Each man passed the flywheel to a colleague 18 to 36 in away. Source of the range unknown; not used for any value. | | low |

Three readings of the texts:
- They bound the crew in September 1913 only between 29 and 18.
- They never say how long the line was or how the men stood.
- Captions twice use "team" and "groups", which allows uneven spacing (pairs or small groups with gaps). The photographs fit that reading: R001 has a gap of about 5 ft before M2 and a gap of about 1.4 pitches between F3 and F4 (D015); R108 has its 6.8 ft fourth gap.

### 1.3 The "second line" in the model

**What it is.**
- `world/layout/dressing_se.json` placements `dress.line2a` and `dress.line2b`. These are two 20 ft pipe benches (`prop.line.pipe_bench_20ft`) at Y 159.5, X 505 to 545, State A only.
- Three background men `bg.man.line2_men.01-03` (`world/layout/background_se.json`, group `line2_men`).
- All carry `source: estimate` and cite only R001. It is part of the D014 background layer (`simulated: false`). It is not a magneto line in the simulation.

**What R001 shows (viewed for this note).**
- Left of and behind the magneto line there is a second pipe-rail line built like it, with a heap of small parts on its top or trough.
- One man stands with his back to the camera on its near side.
- Behind it stand men facing the camera. Two of them, one in a bow tie, hold vertical long-shafted drivers down onto a bench with a row of small parts.
- No flywheel-sized disc is visible on it.
- With the R001 camera, the rail under the back-turned man's hands (plate (1000, 1290)) lies at Y 158.7 to 160.0 if the rail is 27 in high, or 154.8 to 156.1 if 35 in. That is 3 to 8.5 ft north of the magneto line axis. The model's 8 ft agrees with a 27 in rail.

**What the line is.** Not identified. Candidates:
- the transmission assembly, since the Feb 1914 plan labels this bay TRANSMISSION ASSEMBLY, and by late 1914 transmission and magneto were one line (A10);
- the piston-and-rod work, which S001 places in "this same assembling department" (p.111);
- a second magneto slide.

No text supports a second magneto slide (A8, A9). It carries no visible flywheels.

**Inconsistency found.**
- The `dress.line2a` locator says its heights were "scaled against the main line's 35-in rail in the same photo".
- R001 is State A, whose rail is 27 in (`magneto.A.line.height`).
- The men audit reports the line2 rails at 34 in. Scaled against 27 in they would be about 26 in (x 27/35).
- Background layer only; no simulation effect.

### 1.4 Human-factors floor

No anthropometric source is in the ledger (`docs/sources.md` searched for anthropometric terms, shoulder, biacromial and bideltoid). The figures below are **estimates** from general knowledge, unverified in this run:
- shoulder breadth (bideltoid) of an adult man of 1913 about 18 to 19 in;
- clothed (shirt, waistcoat, jacket) about 19 to 21 in;
- chest depth about 9 to 10 in;
- bit-brace sweep 8 to 12 in.

A period source that may give measured shoulder breadth is Davenport and Love, *Army Anthropology* (US War Department, 1921, public domain, 1919 measurements). Not consulted; whether it gives this measure is not verified.

What follows (estimate):
- Men standing square in one line need about 20 to 21 in each. 22 in is just above that floor, not below it.
- Men staggered in depth by at least a chest depth, or turned, can overlap in plan, as R001 shows. Their floor drops toward about 12 to 15 in.
- A brace turned over a wheel lying flat sweeps its crank in front of the man, over the wheel, not beside him. It does not widen his share of the line beyond the wheel (16 to 20 in).
- Without stagger, the comfortable working width for side-by-side men is about 30 in (estimate).

**So the floor does not exclude 22 in. It requires stagger or turning, which the photograph shows.**

### 1.5 Layouts consistent with the evidence

| # | Layout (State A, September 1913) | Working rail for 29 men | For | Against | Confidence |
|---|---|---|---|---|---|
| L1 | One side, about 22 in, men staggered and turned (current) | about 53 ft (+ 8 ft ends = 61 ft) | R001: 8 heads give 20-26 in on any camera variant; hands on wheels give 1.4 pitches per man (D015); men overlap and are staggered; physically possible with stagger (1.4) | R108's visible heads are about twice as far apart (needs hidden men); spacing tied to an OD that is itself uncertain (sec. 3) | **medium-low** (best supported) |
| L2 | One side, about 3 to 3.5 ft, every man visible in R108 | 87-102 ft (+ 8 = 95-110 ft) | R108 visible heads at face value (4 intervals) | R001, the sharper plate and a different stretch or moment, shows about half that; R108's grazing view and R001's stagger make hidden men likely; 95-110 ft fits the 124 ft bay (X 503-627) only if the line starts between X 503 and 532 | low |
| L3 | Both sides (staggered) | about 27 ft per side | none for 1913 | R001: 0 men on the near side, about 9-10 on the far side; R108: 0 on the near side; the near side holds the troughs and an aisle | **very low (reject)** |
| L4 | Two parallel slides sharing the 29 men | about 27 ft each | R001 shows a second pipe-rail line 3-8.5 ft north with men on both sides of it | texts speak of one line (A8, A9); no flywheels visible on the second line, only small parts; identity open (1.3) | low |
| L5 | Grouped ("team to team"): pairs or small groups with gaps, mean pitch between L1 and L2 | about 53-80 ft | captions A4 and A5; R001's 5 ft M1-M2 gap and its F3-F4 gap; R108's uneven gaps and the 6.8 ft fourth gap | no plate shows more than about 10 men, so the overall mean is not measurable | low-medium as a description; adds no measurable mean beyond L1 |
| L6 | Fewer than 29 men at the photographed moment | n/a | R001 is dated April-summer 1913 (THF); R108 is undated; the crew fell from 29 to 18 at undated times (A3) | cannot be tested: no plate shows the whole line | not decidable; compatible with L1 and L5 |

**Assessment.**
- The evidence supports L1, read with L5's unevenness.
- The pass-2 statement "model error: man spacing" (§7.5 item 1) is a reading that assumes every man is visible in R108. It is not established.
- What R108 does establish: the model's men 2 to 5 should not all stand in one plane at even 22 in. A visible-man pattern of about 3.4 ft with hidden men between needs the depth stagger, which `world/layout/crowd_stagger.json` has (12 to 17 cm, low).

---

## 2. State B (spring 1914): men south of the line or at its ends

### 2.1 Known (from the plates; camera sides as in `matched_cameras_slice1.md` §3)

**R002** (S001 p.109, leaf 132, "West End").
- Camera end-on, looking east from about 6 ft west of the line start, near the axis. Left is north, right is south.
- The plate shows:
  - **north (left):** one man in a light jacket, bent over the work at the first stand;
  - **south (right):** one man in dark clothes with a long light apron, hands at the work;
  - a third man (waistcoat, white sleeves) between them beyond the stand;
  - a dim fourth figure at the right edge;
  - a vertical spindle tool at the centre of the stand;
  - stacks of flywheels at the far left (north-west);
  - the large drum at the right edge (finding F9).
- Count: **north 1, south 1 (+1 dim), middle/far 1.**

**R003** (S001 p.110 upper, leaf 133, "Middle").
- **Far side, facing the camera:** two men bent over the work with box-headed geared drivers, and a man with spectacles and a cap whose hands hold a driver at head height. All three face the work across the line. Count: **far (north) side 3**, with 1 or 2 fainter heads behind.
- **Left of the end of the dark work band (plate u about 270):** four men in long white bib aprons. They are seen in profile facing right, hands forward at waist to chest height. Their aprons are unbroken from chest to knee, so nothing at rail height (35 in) is in front of them. They therefore stand on the camera (south) side of the line, or beyond a break or end of the bench. With the current camera at hfov 45, 55 or 65, their feet fall at Y 147-158, i.e. on or across the line's own footprint. The camera's direction is too weak (`matched_cameras_slice1.md` §6) to decide which.
- **Right foreground, near side:** two dark-clad figures with their backs to the camera.
  - One reaches up with both arms to the work or tool at about head height, directly in front of the spectacled man.
  - The other stands beside a waist-high surface carrying flywheels with magnets fitted.
  - No apron is visible on either.
- Count: **near (south) side or beyond the band: 6** (4 apron men, 2 dark figures).

**R004** (S001 p.110 lower, leaf 133, "Eastern End").
- Camera beyond the drive end looking west. Right is north.
- The racks of finished flywheels stand right of the line (north).
- The visible men (5 to 7) stand left of the line's image. The current camera (low) puts the floor under them at:
  - man in light overalls, arm on a work surface: about (585, 147);
  - long-apron man with a light tag or badge on his chest: about (590.6, 151.1), at the line's east end;
  - group further left: about (582.7, 144);
  - that is, 0 to 7.5 ft south of the axis.
- One dark figure is motion-blurred, probably walking.
- Count: **north 0, south or east end 5 to 7.**

### 2.2 Who they are (inference, with the reason)

**Line workers (medium where hands are on the work and an apron is worn).** Long aprons are the assembler's dress in every magneto plate (R001 M2, R002 south man, R003 apron row, R004 apron man).
- R002's south man: hands at the work at the first stand.
- R003's three far-side men: tools on the work.
- R004's overalls man: arm on the work.
- R003's apron row: aprons and working postures. Low-medium that they work the magneto line rather than a side bench, because their facing is odd for line work.

**Not settled.**
- The two dark-clad near-side figures in R003: no apron, dark coats; one reaches to the work, the other stands at flywheels on a waist-high surface. Candidates: near-side operator, stock or rack man, inspector, foreman. Low.
- R004's group south of the east end, 2 to 7.5 ft off the axis, so partly beyond arm's reach of the line if the camera is right. Candidates: men at the drive and unload end, relief men, inspectors, stock men. Low.
- The text names no inspector, stock man or foreman on this line. S001's "inspector" passages belong to the piston-and-rod bench (`magneto_inputs_review.md` line 81).

**Which stations stood where.**
- No source says. The text gives only the count (A2; "4 men were taken out of the line").
- What the plates allow:
  - the loading end (station 1, op01 load) was worked from both sides (R002, medium);
  - along the middle, some workers were on the south side, or there was a break in the bench (R003, low-medium);
  - at the east (rack and drive) end, men stood south of the line or at its end, with the racks north (R004, low).
- The per-station sides in `sim/params/sensitivity/magneto_B_bothsides.json` (`side_14` = 1,1,2,2,1,2,1,2,1,2,1,1,1,2) were chosen by a method (fewest re-presentations), not read from the plates. Nothing in the plates contradicts or confirms them station by station.

**Summary.** Three of three State B plates show men south of the line or at its ends: 1 + 6 + 5-7 against 1 + 3 + 0 on the north side. The model's all-north placement (`world/layout/magneto_B.json` `sides.workingSide` "N"; `magneto.B.stations.side_14` all 1) is contradicted for the line as photographed. Whether the south-side men are line operators is medium for R002, low-medium for R003 and low for R004.

---

## 3. Flywheel outside diameter

> **Superseded on the outside diameter (D023, 2026-12-10).** The dimensioned Ford record print of T-701-C (S311) gives 14.625-14.635 in finish; `magneto.A.flywheel.diameter` is 14.63 in (sourced, medium, range 14.5-16 in). The 16 in reading and the 16-20 in range below are kept as history only.

### 3.1 Every constraint found

| # | Constraint | Source (date) | What it gives | Depends on | Confidence |
|---|---|---|---|---|---|
| F-a | Partial drawing T-701-C, scaled from the printed "13 1/8 DIA" (cross-checked against "1 5/8 R" within about 5 %) | S135 (undated drawing; not on disk; values from `magneto_estimates.md` §6 and `flywheel_dimension.md`) | outer tapped holes on a circle of about 14 in; outermost **visible** arc at r 7.7-7.9 in; drawing cropped at the top | the earlier run's scaling | low |
| F-b | "the flywheel of the Ford motor is practically a thin cast-iron disk, perhaps 18 in. in diameter, which only requires to be turned, bored, drilled and tapped for the magnets which are fastened solidly to it" | S154, AM 28 Aug 1913 p.351, **re-read on the page image in this run** | about 18 in, of the flywheel itself (the machined disk), hedged | an engineer's round figure | medium for "about 18" |
| F-c | Bare-wheel rim fit with the radius free | R001 pass 2 (`diameter_free`) | 19.8 ± 0.8 in (statistical) | rail top 27 in (derived), rim and rail cross-section (estimates), f fixed at 4920 px; the same model misses the floor flanges by 207-248 px and edges L0 and L6 by 75-280 px, so the systematic error is larger than the sigma, I judge ± 2 in | low |
| F-d | Ratio on the bare wheel F1 in R001: a turned step on the face at 0.78 ± 0.03 of the outer diameter (left and right tips (890, 2010) and (1802, 1900) for the rim, (1045, 1970) and (1758, 1910) for the step; full-res px, read on 2.1-2.3x zooms) | S107 (Apr-summer 1913) | OD = step diameter / 0.78 | identity of the step. If it is the drawing's "13 1/8 DIA" (not verifiable here), OD = 16.8 in (16.2-17.5) | low |
| F-e | Magnets and clamp screws lie inside the rim; screw heads visible on the rim band of the fitted wheels in R001 | S156 (1913, OCR); S157 (1922, OCR); R001 zooms of F2 and F3 | the outside diameter of what travels = casting OD (magnets do not project) | | medium |
| F-f | Weight 35 lb finished gray iron; "thin disk" | S001 p.277 (300), high; S154 | at an assumed 0.26 lb/in³ (estimate), a plain disk of 35 lb is 0.67 in thick at 16 in, 0.53 at 18, 0.43 at 20; with a 1.75-1.9 in rim (R001 ratio) the web gets thinner still as OD grows | cross-section unknown | weak; leans against 20 in if the sixteen 3/8-24 magnet-bolt holes need about 1/2 in of metal (`magneto.A.fastener.revs_to_seat`, estimate) |
| F-g | Pin ratio (triple-gear pins, bored .6755 in, S001 p.277) against OD on F1 | S001; R001 | tried: visible pin tops are 33-45 px against an OD of about 920 px, so OD is 14-22 in; the tops look like heads, not shanks | identity | **not usable** |
| F-h | Magnet dimensions | S134 (thickness 5/8 in, 1909-14, dealer, medium); S137 (weight snippet, low) | no length or width of the V magnet is sourced | | **no constraint** |
| F-i | Trough width, rail gauge, pipe-leg spacing, chain or slide pitch | none | all estimates; no source gives a unit pitch (`magneto_stocks_and_tools.md` §2; A11) | | **no constraint** |

### 3.2 What the "16 in" and "18 in" refer to

- **S154's 18 in** is the flywheel disk itself, as machined. The sentence is about turning, boring, drilling and tapping it.
- **S135's 16 in** comes from the outermost arc **visible** on a drawing cropped at the top. It is a lower bound on the casting OD (about 15.5 in or more). It is a central value only if that arc is the rim, which cannot be checked without the drawing.
- **The magnet circle and coil circle** are inside the rim (F-e). The unit on the line is no wider than the casting.

The current range of `magneto.A.flywheel.diameter`, 15.5-16.5, therefore treats a lower bound as a central value with a symmetric interval. That is a misreading of what S135 measures.

### 3.3 Best value and interval (outside diameter of the unit on the line)

- **Best value: about 18 in.** This is the only printed figure (dated August 1913, State A). The two photo-based readings bracket it: F-d gives 16.8 if the identification holds; F-c gives 19.8 with large systematic error.
- **Interval: 16 to 20 in.**
- **Confidence: low.**
- Nothing on disk is a dimensioned source in the sense of D013. The cheapest certain answer is still a tape on a surviving 1911-19 non-starter flywheel (`flywheel_dimension.md` §"what would settle it").

### 3.4 Consequence for the minimum pitch (arithmetic on inputs only; D019)

| OD (in) | Minimum pitch on a slide, wheels touching: OD + 0 to 0.5 in | Chain pitch with a 2 in dog (`magneto.B.work.pitch` rule, estimate) | State A spacing if tied as 1.4 x slide pitch (D015) | 29 men x spacing + 8 ft ends |
|---|---|---|---|---|
| 16 | 16.0-16.5 | 18 | 23 in | 64 ft |
| 18 | 18.0-18.5 | 20 | 26 in | 71 ft |
| 20 | 20.0-20.5 | 22 | 29 in | 77 ft |

- Every value in the interval puts the minimum pitch at 16 in or more.
- So the tension D019 (c) records is not relieved by any reading of the diameter. It grows as the OD grows.
- No score or output is inferred here.

---

## 4. Recommendations

### Q1: State A spacing. **Gap (keep the estimate, widen the range).**

1. `magneto.A.station.spacing` (`sim/params/magneto_A.json`).
   - Keep the value: 22 in now, or 1.4 x `magneto.A.work.min_pitch` if D015's tie is applied (23 in at OD 16).
   - Widen the range from 18-30 to **18-42 in**. The upper bound covers R108 read at face value (L2).
   - Add S001 p.19 caption ("from team to team") and p.102 ("groups of workmen") to the notes as the textual basis for uneven spacing.
   - Record the R108 head measurements (sec. 1.1) and the hidden-man reading.
   - Confidence stays low.
2. `magneto.A.line.length`.
   - Keep 60 ft. Range 45-80 becomes **45-110 ft**, so that L2 can run as a named sensitivity.
   - In the notes, give L2's line length as 95-110 ft and its consequences:
     - a start between X 503 and 532 (so that it ends by X 627);
     - trough bays (`magneto.A.prop.bay01`..`bay15`, `prop.trough01`..`15`) rising from 15 to about 26 at the 4 ft layout bay;
     - stocks re-bound to the nearest trough (`world/src/stocks.ts`);
     - the D020 hangings extended along the line;
     - no column clash, since the line at Y 151.5 runs between girder rows Y 141.5 and 161.5.
3. **Not a correction:** the pass-2 "model error" wording for R108 (§7.5 item 1) should read "R108's visible heads are about 3.4 ft apart; this equals 22 in only if about every second man is hidden".
4. Correspondences.
   - R108's `man2_along` to `man5_along` checks test "every man visible", not the camera. Label them so, or drop them as checks.
   - R108's `man1_along` and R001's `fwX` both assume st01 at X 530 + 4 ft + 0.5 x spacing. Re-derive them if the spacing or the 4 ft entry ever changes.
5. **No change** to `magneto.A.workers.side_of_line` (one side; L3 rejected).

### Q2: State B sides. **Modelling choice (needs a decision).**

- The plates' content is clear: men stand south of the line or at its ends in all three plates.
- Their role is not clear, and S001 is silent. This is the same evidence D009 (d) used and D010 (b) withdrew. Pass 2 adds R004 and the R003 apron row, but no new source.

Options, neither chosen from any output:

**(a) Both sides becomes the baseline.**
- Promote `sim/params/sensitivity/magneto_B_bothsides.json`: `magneto.B.workers.side_of_line` = `both_sides`, `magneto.B.stations.side_14` and `magneto.B_early.stations.side_18` as there.
- This changes station times (re-presentation charges), so it needs a D-entry and a run.
- Layout consequences:
  - `world/layout/magneto_B.json` `sides` and per-station `side`;
  - a parts ledge on the south side too (the north-only ledge would be out of reach);
  - the drop cords (`dress.cord01-05`, north only) mirrored.
- R003 needs about 16 ft clear south of the axis (F5): the estimated piston-bench row at Y 131.5 / 134.75 stays as it is or moves south.

**(b) One-sided simulation kept; the south-side figures are modelled as non-simulated roles.**
- Roles: stock or rack men at the east end, an inspector or foreman in the middle.
- Placed in the D014 background layer with work in front of each man (D021 rule 3). Station times unchanged.
- This rests on the low-confidence role reading of sec. 2.2.
- R002's south-side man at the loading stand is hard to explain this way.

Either way:
- Record R002 (west end, both sides, medium) as the strongest plate.
- Give `magneto.B.workers.side_of_line` the counts of sec. 2.1.

### Q3: Flywheel diameter.

**Correction of a misreading (apply regardless of effect).** The range of `magneto.A.flywheel.diameter` is not 15.5-16.5.
- S135 bounds the OD from below at about 15.5 in.
- Set the range to **16-20 in**, with the reasons in sec. 3.2.
- Same range for every id derived from it:
  - `magneto.A.work.min_pitch` (OD + 0 to 0.5);
  - `magneto.B.work.pitch` (OD + 2; its range 16-36 already covers it);
  - the D013 sensitivity "18 in" stays inside the new range.

**Modelling choice (needs a decision; D013 must be amended to do it).** Move the central value from 16 to **18 in**.
- D013's rule says a change waits for a dimensioned source. None was found, so under D013 as written the value stays at 16 and 18 stays the named sensitivity.
- My evidence centre is 18 (16-20), from a dated printed figure bracketed by two photo readings.

If 18 is adopted, what follows:
- `magneto.A.work.min_pitch` becomes 18.5 in;
- `magneto.A.station.spacing` becomes 26 in if tied by D015;
- `magneto.A.line.length` becomes about 71 ft;
- `magneto.B.work.pitch` becomes 20 in;
- the flywheel assets' radius changes. The trough's inner edge is 9.5 in from the axis and the wheel radius becomes 9 in, so the wheel overhangs the near rail more. R001's cross-section misfit (pass-2 §7.3) should then be rechecked;
- **R001's camera must be re-solved**: its scale comes from `flywheel_rim_16in` (r 0.6667 ft) and its X from `fwX` = st01 = 534.917. R108 is not affected (no wheel in its fit).

---

## 5. Conflicts and inconsistencies for the chief architect (both readings; no choice made)

1. **R108 against R001 on spacing.**
   - R108's visible heads are about 40 in apart (34-46); R001's are about 23 in (20-26). Both are 1913, the same line, low rail.
   - Reading 1: R108 hides about every second man (supported by R001's stagger and R108's grazing view).
   - Reading 2: density differs along the line or over time (L5, L6).
   - Reading 3: R108 shows every man and R001's stretch is unusually dense.
   - Sec. 1.5 ranks them L1 > L5 > L2.
2. **D015 not fully carried into the tables.**
   - D015 said `side_of_line` confidence becomes medium with S107 added, and that `station.spacing` is expressed as 1.4 x `min_pitch`.
   - `sim/params/magneto_A.json` still has `side_of_line` at confidence low with source S001 p.19 only.
   - `station.spacing` notes still say "about 1.3 flywheels per man => 1.3 x 16.5 = 21.5 in".
3. **`magneto.B.workers.side_of_line` one-sided baseline (D010 b) against the three State B plates** (sec. 2). Same evidence as D009 (d), now read with calibrated cameras.
4. **Flywheel OD.** S135 (lower bound about 15.5, read as 16 ± 0.5) against S154 ("perhaps 18", dated Aug 1913) against R001 (19.8 ± 0.8 stat, ± 2 systematic) against R001's face step (16.8 if it is the 13 1/8 in feature). D013's rule keeps 16 until a dimensioned source exists.
5. **`dress.line2a` heights scaled against a 35 in rail in a State A photograph** whose rail is 27 in (sec. 1.3). Background only.

---

## 6. Method details, not done, not verified

**Inputs to repeat sec. 1.1.**
- Solver variants: `R108.corr.json` `operative` and `alt_edge_pipe`; `R001.corr.json` `operative`, `hfov51` and `diameter_free`.
- Head pixels as listed in sec. 1.1.
- Head planes Y 152.3, 152.8, 153.3, 153.5 and 153.8.
- Monte Carlo: 4,000 draws, fixed seed, pose covariance from the solver's `cov` scaled by max(s2, 1).
- Back-projection: intersect the pixel ray with the plane Y = const.
- The scripts were throw-away files in the session scratchpad. They are not committed (the brief allows one note only).

**Not done.**
- No ellipse fit of the F1 face step. Sec. 3.1 F-d is two tip readings by eye.
- No measurement of the clamp-screw circle against the OD.
- No new correspondence or camera solve.
- The R003 apron men's positions are not resolved: the camera direction is too weak.
- The July 1914 Engineering Magazine plates (`protocol_em_july1914_photos.md`) are still not on disk. They are the same photographs at a better screen and could settle R003's apron row and R004's group.

**Not verified.**
- S001 p.285 (leaf 308) wording: OCR only.
- The S135 drawing: not on disk; values are from earlier runs.
- The anthropometric figures in sec. 1.4: estimates.
- The R108 = R001 M6 identity: weak.

---

## 7. Rights

| Item | Status | Use here |
|---|---|---|
| S001 page images and plates (R108, R002, R003, R004) | public domain (US 1915), PD-ship | viewed |
| R001 (NARA 1633486) | public domain, PD-ship | viewed |
| S154 page image | public domain (US 1913) | viewed; one sentence quoted |
| S120 | public domain (US 1922) | quoted from `d001_evidence.md` |
| S135 | copyrighted article; drawing held by The Henry Ford | not on disk; cited only |
| S101, S134, S137 | copyrighted | cited and paraphrased only |
| Images | none saved in the repository | contrast-stretched zooms were made in the session scratchpad only |
