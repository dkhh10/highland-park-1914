# Piston-and-rod assembling benches: how many, how many men, where (State A and State B)

Historian, 2026-12-19, branch `hist-pistonbench` from `main` cf69a2d6. Asked by the chief architect after
D198 ("Bench density ... queued for a check"). This note gives evidence and a recommended layout per state.
It changes no layout and no code. If it is applied, it moves men in the R110, R111 and R112 views, so the
chief architect rules first (D082, D087).

## 0. Short answers

| Question | Answer | Confidence |
|---|---|---|
| 1. Benches, State B (April 1914) | **2 benches**, a "North Bench" and a "South Bench". They did the **whole** piston-and-rod job of the plant, not an experiment on 2 of several benches. | high |
| 1. Benches, State A (Sept 1913) | **2 benches**, the same benches ("benches were the same as now used"). | medium (the text describes the practice just before the change; that nothing changed between Sept 1913 and then is assumed) |
| 2. Men per bench, State B | **7**: 3 assemblers on each long side plus 1 inspector at one end. 14 men on the 2 benches. | high for the crew; medium that the change was in place by April 1914 (section 3) |
| 2. Men per bench, State A | **14**: 7 men on each long side, each doing the whole job. No inspector, no slide. 28 men on the 2 benches. | high for the old practice; medium that it applied in Sept 1913 |
| 2. Date of the change | Between about December 1913 and late April 1914. Two readings (conflict P1): around the turn of the year (the stop-watch study was made in a "9-hour day"), or March to April 1914 (the chapter's "now" is May 8, 1914, and the change was "less than two months" before it). | medium |
| 3. Position | No non-scored source gives a position finer than the department. The benches stood in the motor-assembling department, the same "assembling department" as the magneto line (S001 p.111). The 20 Feb 1914 plan labels that department X 484-627, Y 62-133, with a strip X 484-503 up to Y 207. The names "North Bench" and "South Bench" put one bench north of the other. The long axis is E-W, with the inspector at the west end, but that rests on caption text of scored plates (flag F1). Our Y 131.5 row and Y 143 bench stay estimates. | department: high; anything finer: low |

Model now (`world/layout/background_se.json`): 25 men at 5 benches in State A, and 36 men at 7 benches in
State B. The sources support 28 men at 2 benches (A) and 14 men at 2 benches (B).

## 1. Evidence used (non-scored only)

All S001 text quoted below was read on the page images (`docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`,
leaf = PDF page, printed page = leaf - 23), unless marked OCR.

| # | Source, page (leaf) | Date of statement | What it says (quote or close paraphrase) | Bears on |
|---|---|---|---|---|
| E1 | S001 p.105 (leaf 128), text above the plate | spring 1914 | The piston and connecting-rod assembling was "changed within the last two months, so that now 14 men assemble 4,000 pistons and connecting-rods in one 8-hour day, instead of the 28 men employed to do exactly the same work less than two months ago, and with no change whatever in the tools used, nor in the ultimate operations performed." | Q1 (whole job), Q2, date |
| E2 | S001 p.106 (leaf 129) | old style, before the change | "In the old style, where each man did the entire job (average time about 3 minutes), each bench had 7 piston-holding special vises on each side, with no inspector, and no inclined work-slide over the bench—14 men to each bench, 2 benches, 28 men in all, who assembled 175 pistons and rods, average, in 9 hours of each man's time". "Operations, tools, and benches were the same as now used in working the new methods, save that 7 of the 14 vises are now removed from each bench." "The flat-top sheet-metal covered benches are 14 feet long and 4 feet wide." | Q1, Q2 (A), bench size |
| E3 | S001 p.106 (leaf 129) | the study that led to the change | "the motor-assembling foreman analyzed the time with the stop-watch and found that 4 hours out of the 9-hour day were spent in walking". "In a day or two the foreman had split the single man into 3 men, and reported ... that he had no use for 14 of [p.108] the 28 men on the piston-and-rod-assembling job". | Q1 (whole job), date |
| E4 | S001 p.108 (leaf 131) | new style | Old style: "Time 3 minutes and 5 seconds; no inspection; 14 men on one bench." New style: "Bench provided with slide, 3 men on each side of bench and inspector at one end of bench." Operations 1 to 3 about 10 s each; Operation 4, inspection. | Q2 (both states) |
| E5 | S001 p.109 (leaf 132), text column only | new style | "The best time record for 7 men, 6 assemblers and 1 inspector, is 2,600 piston and rod assemblies turned out in 8 hours". "Average time, 2,400 assemblies in 8 hours, with 7 men". "The vises are 60 inches apart, so that there is only 30 inches reach required". The slide "delivers the completed assemblies close in front of the inspector" (p.110). | Q2 (B), spacing |
| E6 | S001 p.110 (leaf 133), OCR only | new style | "the new method by which 14 men are made to do more and better work than 28 men did before". | Q1 (whole job) |
| E7 | S001 p.104 (leaf 127), drawing "Plan and Elevation of Piston-and-Rod-Assembling Bench and Slide, Showing Dimensions" (not a scored plate) | new style | Bench 14 ft 0 in by 4 ft 0 in. On one long side, 3 vises at 18 in from one end, then 5 ft 0 in and 5 ft 0 in, then 2 ft 6 in to the other end. On the opposite side, 3 vises opposite these and a fourth near the end. The slide runs the length of the bench and overhangs the high end by 18 in. It is 18 in high there and falls to the inspector's block (G) at the other end. The inspector (I) stands beyond that end. In all, 7 vises: 6 for the assemblers and 1 at the inspector's end. E4 says the inspector "places piston in pin-holding jig". | Q2 (B), man places |
| E8 | S001 p.106 (leaf 129) | new style | "After inspection, the inspector places the assemblies on one or another of four shelves, according to center marks on the piston head, and the pistons are paired for weight on opposed crank-throws by the motor assembler." | furniture (B) |
| E9 | S001 p.111 (leaf 134) | written spring 1914 | "It was in this same assembling department that the first moving assembly line, that for assembling the Ford fly-wheel magneto, was installed." | Q3 |
| E10 | S001 p.117 (leaf 140), OCR only | "now, May 8, 1914" | The motor-assembling passage of the same chapter is dated "now, May 8, 1914". The same passage gives October 1913 figures for men "working 9 hours" and May 1914 figures for men "working 8 hours". | date |
| E11 | S106, The Engineering Magazine, July 1914, headnote p.507 (HathiTrust OCR, cited from `docs/research/periodicals.md` section (iv); not re-read here) | written by about June 1914 | "In the piston and rod assembly 14 men are doing more and better work than 28 men did a few months ago." | Q1 (whole job), date |
| E12 | S146 (American Machinist, 15 Jan 1914, p.125) and S148 (Iron Age, 8 Jan 1914, p.150), as recorded in `docs/sources.md` | January 1914 | Ford announced three 8-hour shifts in place of two 9-hour shifts. | date (the "9-hour day" of E3) |
| E13 | S120, Ford with Crowther, "My Life and Work" (1922), ch. V, Project Gutenberg #7213 (plain text, read 2026-12-19) | 1922, restating 1914 | "There were two benches and twenty-eight men in all"; "They cut down the squad from twenty-eight to fourteen men"; "Now seven men turn out twenty-six hundred assemblies in eight hours." | Q1, Q2 (corroboration only: the wording follows S001; not independent) |
| E14 | S001 p.120 upper (leaf 143), photograph "Operations 44-47—Placing the Cam-Shaft and Gear Assembly" (photo index R114; non-scored; 300 dpi crop of the page image) | spring 1914 (motor list of May 1914) | At the left edge, a shelf rack with at least 3 shelves. On them stand piston-and-rod assemblies on their crowns with the rods up and the big-end eyes open (identification medium). The rack stands beside the motor-assembling line. | Q3 (weak) |
| E15 | S001 p.123 (leaf 146), OCR only | spring 1914 | Motor list: "49. Fit pistons" on the motor-assembling line. | Q3 (weak) |
| E16 | S106 v.47 p.20, ground plan of 20 Feb 1914, as scaled in `docs/research/architecture.md` section 1.3 and `world/layout/plant.json` departments | 20 Feb 1914 | MOTOR ASSEMBLY X 484-627, Y 62-133, plus a strip X 484-503 up to Y 207. TRANSMISSION ASSEMBLY X 503-627, Y 133-170, directly north of it. No piston bench is drawn. | Q3 |
| E17 | S001 p.115 (leaf 138), OCR only | June 1913 onward | "the foreman of the assembling room" split transmission-cover assembling into 23 operations "on flat-top metal tables". | Q3 (what else stood in the room) |

## 2. Benches: two, and they were the whole job

Five statements treat the 28 men, later 14, as the whole piston-and-rod job:
- E1: "exactly the same work";
- E2: "2 benches, 28 men in all";
- E3: "the 28 men on the piston-and-rod-assembling job";
- E6: "14 men ... than 28 men did before";
- E11: "In the piston and rod assembly 14 men ...".

No source names a third piston-and-rod bench, or any piston-and-rod work done elsewhere. E1 and E2 give the
same total from the same arithmetic: 14 men per bench times 2 benches. So S001's two benches were not a trial
on 2 of several benches. **They were the whole operation, in both states.**

Shifts do not change the count of benches. The plant ran two 9-hour shifts before January 1914 and announced
three 8-hour shifts in January 1914 (E12). Whatever the number of shifts, the vises set how many men could
work at the benches at one time:
- old style: 14 vises per bench, 28 places on the 2 benches;
- new style: 7 per bench (6 assemblers' vises and the inspector's jig), 14 places.

A camera sees one shift. So it can see at most 28 men at the benches in State A and 14 in State B.

E1 and E5 disagree on output, and this does not affect the bench count. E1 says 14 men assemble 4,000 in an
8-hour day. E5 gives an average of 2,400 per bench of 7 men in 8 hours, which is 4,800 for two benches. Both
are output figures and are not used here.

**State A (Sept 1913).** E2 describes the practice "less than two months" before the chapter was written,
and says the benches were the same then as after the change. No source describes the benches in September
1913. With no evidence of a change between Sept 1913 and the turn of the year, State A takes the same 2
benches. Estimate on that one point; confidence medium.

## 3. Men per bench, and the date of the change

| State | Practice | Men per bench | Inspector | Slide, shelves | Total |
|---|---|---|---|---|---|
| A, Sept 1913 | old style: one man does the whole job (6 operations, 3 min 5 s) | 14 (7 on each long side) | none | no slide; no four-shelf sort | 28 |
| B, April 1914 | new style: 3 operations of about 10 s, then inspection | 7 (3 on each long side and the inspector) | 1 at one end of each bench | slide on each bench; four shelves at each inspector (E8 says "four shelves"; one set per bench is assumed) | 14 |

**Date of the change: conflict P1, both readings.**
- **(a) Around the turn of 1913/14.** The foreman's stop-watch study found 4 hours of walking "out of the
  9-hour day" (E3), and the split followed "in a day or two". The plant left the 9-hour day in January 1914
  (E12), so on this reading the change was made by about mid-January 1914. E11's "a few months ago", written
  by about June 1914, fits this reading. "Within the last two months" (E1) would then date the writing of the
  piston passage to about February or March 1914. That agrees with Arnold's other "time of this writing"
  date, March 9, 1914, in the May 1914 instalment (`docs/sources.md`, S106).
- **(b) March to April 1914.** The chapter's motor passage is dated "now, May 8, 1914" (E10). If the piston
  passage was written at the same time, "less than two months ago" puts the change after about 8 March 1914.
  On this reading, "9-hour day" is habit, or the walking study came well before the split.

Under (a), State B certainly has the new style. Under (b), it most likely does, but a change in late April
cannot be excluded. Either way, by the time of the chapter's photographs (spring 1914) the new style was in
use. **Recommendation: new style in State B and old style in State A. Confidence medium.** The `docs/sources.md`
note "before the spring 1914 change" (historian r18) takes reading (b) without saying so.

**Where the men stand** (E7, E5; new style):
- Each long side has 3 men, opposite one another, at their vises. The vises stand 2.5 ft, 7.5 ft and 12.5 ft
  from the inspector's end (E7 measures 18 in, 5 ft, 5 ft and 2 ft 6 in from the other end). Their pitch is
  60 in (E5).
- The inspector stands beyond the bench end, at the low end of the slide, with his block. The four shelves
  are near him.
- Which operation each vise did along a side is not given. E5 says only that the part passes from operation 1
  to 2 to 3 within 30 in of reach.

Old style: 7 men on each long side of a 14-ft bench. If the vises were evenly spaced, that is a pitch of
about 24 in (arithmetic, an estimate). The new 60-in vise positions do not fall on a 24-in grid, so the vises
were either moved or not evenly spaced before. The old pitch stays an estimate.

## 4. Position

No non-scored source places the benches more finely than the department.

1. **Department (high).** The piston-and-rod work belonged to the motor-assembling department. The text
   names "the motor-assembling foreman" and returns "from the motor-assembling line" (E1 to E3). It is the
   same "assembling department" as the magneto line (E9).
2. **Plan (conflict P2, both readings).** On the 20 Feb 1914 plan (E16), MOTOR ASSEMBLY is Y 62-133 (with the
   strip X 484-503 up to Y 207). Our benches:
   - our South Bench (Y 129.5-133.5, men to Y 134.75) straddles the north edge of that label;
   - our North Bench (Y 141-145) stands in the plan's TRANSMISSION ASSEMBLY bay.

   Reading (i): the plan labels bound the department. Both benches then belong at or south of Y 133, or in
   the west strip.

   Reading (ii): the "assembling department" of E9 and E17 spans the plan's motor- and transmission-assembly
   bays. The same "foreman of the assembling room" ran the transmission-cover tables, and the magneto line
   of the same department is placed in the transmission bay (Y 151.5; `magneto_location.md`, confidence
   low-medium). Then the label edge at Y 133 does not bound the benches, and our rows can stay.

   The evidence does not decide between (i) and (ii). (ii) is the reading the model already uses for the
   magneto line.
3. **North and south (caption text, flag F1).** The plate captions read "South bench, looking east; inspector
   at left front" (S001 p.105) and "North Bench ... Looking from the southwest corner; inspector at the left
   front" (S001 p.107). Read as text only, they say:
   - one bench stood north of the other, both with corners on the compass axes;
   - their long axis ran E-W, with each inspector at the west end.

   This is caption text printed under scored plates. I did not look at the plates for it, but the chief
   architect should rule whether D082 also covers caption text. Without the captions, orientation and the
   north/south arrangement are unsourced.
4. **Near the motor line (weak).** Finished assemblies went to the motor line, where "49. Fit pistons" was
   done (E15). A shelf rack of piston-and-rod assemblies stood beside the line at operations 44-47 (E14).
   Either the four sorting shelves were carried to the line, or the benches stood near it. Neither the
   distance from the line nor the side of the line is shown.

**Recommendation for position:** keep the two benches the model already treats as the South Bench and the
North Bench:
- South Bench: `bg.piston_bench.07` at X 552.46, Y 131.5, with slide `bg.south_piston_bench.01`;
- North Bench: the `far_piston_bench_north` bench at X about 572, Y 143, with `north_piston_bench`.

Leave their places as estimates (low). Under reading (i) of P2 the North Bench would move south of Y 133;
that is a layout ruling, not a source fact.

## 5. Recommended layout per state

| | State A (Sept 1913) | State B (April 1914) |
|---|---|---|
| Piston-and-rod benches | 2 (North and South), 14 x 4 ft | the same 2 |
| Men per bench | 14: 7 on each long side, about 24 in apart (pitch an estimate), all doing the whole job | 7: 3 on each long side at 60 in, opposite (E7), and 1 inspector beyond the west end (west from the captions, F1) |
| Inspector | none | 1 per bench, with block, jig and four shelves |
| Slide | none | 1 per bench, high end east, low end at the inspector (E7; direction from F1) |
| Men in all | 28 | 14 |
| Position | as State B (benches unchanged, E2), estimate | South Bench row Y 131.5, North Bench Y 143: estimates, low |
| Confidence | medium (count), low (position) | high (count, crew), medium (date), low (position) |

What this means for `background_se.json` (for the chief architect's ruling; nothing has been changed):
- **State B:** 36 men become 14. Keep 6 assemblers and 1 inspector at the South Bench, and 6 and 1 at the
  North Bench:
  - the South Bench now has 5 men (`piston_bench` .07, .08, .10, .11, .12) and no inspector, so it needs 1
    assembler and 1 inspector added;
  - the North Bench has 5 assemblers and the inspector (`far_piston_bench_north` .01-.03, .05, .06;
    `north_piston_bench`.01), so it needs 1 assembler added.

  The other 5 benches and their 22 men have no source as piston-and-rod benches: `piston_bench` benches .01,
  .13 and .19 with men .01-.06 and .13-.21, `far_piston_bench`, and the east `far_piston_bench_north` bench
  with men .08-.12. They came from the scored plates (the "about 10 men per bench" of R110-R112, and "men
  and dark mass" at R003 and R004 left). Their removal is the chief architect's ruling.
- **State A:** 25 men become 28. The North Bench must exist in State A too; it is B-only now. Each bench gets
  14 men, 7 a side. There is no slide, no inspector and no shelves. The other benches go as in State B.
- **Bench loads and stock** (totes, piles, litter on the extra benches) go with their benches. On the two
  kept benches the stock quantities stay estimates (as `mach_detail.md` section 3 says).
- **Other men in the department are not ruled out.** The motor-assembling department held the motor lines
  and many more men than these benches (E10). The transmission-cover work of the same room was done "on
  flat-top metal tables" (E17). If the chief architect wants the space filled, the extra benches could be
  re-sourced as such work. That needs its own sourcing, and E17 gives no table count or position.

## 6. Conflicts and flags for the decision log

- **P1, date of the change.** Reading (a) puts it around the turn of 1913/14: the "9-hour day" of the
  stop-watch study (E3, E12) and "a few months ago" (E11). Reading (b) puts it in March to April 1914: "less
  than two months ago" (E1) measured from the chapter's "now, May 8, 1914" (E10). Effect: State B new style
  under (a), probably new style under (b).
- **P2, plan label edge.** MOTOR ASSEMBLY ends at Y 133 on the Feb 1914 plan (E16). Our North Bench and the
  magneto line stand north of it, in the TRANSMISSION ASSEMBLY bay. Readings (i) and (ii) are in section 4.
- **P3, error in `docs/research/mach_detail.md` section 3.** It reads the best record as "3,600" (from
  OCR). The page image (leaf 132) reads **2,600**, and S120 has "twenty-six hundred". The "77 1/13 seconds"
  printed beside it is close to 2,600 (8 h x 7 men / 2,600 = 77.5 s) and far from 3,600 (56 s).
- **P4, output figures in S001 disagree with each other.** 4,000 in an 8-hour day by 14 men (E1) against an
  average of 2,400 per bench of 7 in 8 hours (E5, 4,800 for two benches). S120 misreads the old record as
  "one hundred seventy-five assemblies a day" for all 28 men. S001 says 175 per man in 9 hours. Not used.
- **F1, caption text of scored plates.** The north/south names, the E-W axis and the inspector at the west end
  rest on the captions of R110 and R111. These are text, not image content. The chief architect should rule
  whether D082 covers caption text.
- **The layout's "why" texts.** `piston_bench` ("about 10 men per bench on both sides"), `far_piston_bench`
  ("15 to 20 heads") and `far_piston_bench_north` (men at plate u/v in R110) take their counts and places
  from scored plates. They are D082-derived in the same way as the crowd weights of D196.

## 7. What was looked at, and what was excluded

- **Read, page images:**
  - S001 leaves 127, 129 and 131 (whole pages);
  - text-only crops of leaves 128 (top) and 132 (the left column, one line strip across the page, and the
    bottom text);
  - leaves 136, 141 and 143 (photographs R029, R030, R113, R114 and R115; non-scored);
  - a 300-dpi crop of the rack in R114.
- **Read, OCR only:** S001 leaves 127-134, 138-140 and 146.
- **Read from the repository:**
  - `docs/research/periodicals.md` sections (iii) and (iv);
  - `docs/research/magneto_location.md` sections 0-4;
  - `docs/research/architecture.md` section 1.3;
  - `docs/reference/photo_index.md` (R078-R082, R110-R116 rows);
  - `docs/research/mach_detail.md` section 3;
  - `world/layout/background_se.json` (piston groups, men, benches);
  - `world/tools/make_background.ts` (lines 454 and 469).
- **Searched, nothing on Ford piston-and-rod assembly:** the local American Machinist OCR (v.38, v.39, v.40,
  v.41: 1913-1914; Colvin's Ford series covers piston machining, S154, not assembly); one web search (no
  relevant result).
- **Read on the web:** S120 (Gutenberg #7213 plain text, ch. V). It was read in the terminal and not saved.
- **Not read:** S147 for piston assembly (the photo index lists only piston machining, R078, post-B); the
  HathiTrust July 1914 page images (blocked earlier); Nevins and Hill, Sorensen and Klann.
- **Excluded as evidence:** R001, R002, R003, R004, R108, R110, R111 and R112. None was opened for this note.
  - **Accident:** the first text crop of leaf 128 cut too low and showed the top third of the R110 halftone.
    Nothing was read or measured from it, and it is not used. The crop of leaf 132's left column showed a
    dark sliver of the R002 halftone's edge; nothing was used.
  - Captions of R110 and R111 are used as text only, under flag F1.
- **Rights:** S001, S106, S120, S146 and S148 are public domain (US, published 1914-1922). S001
  photographs are PD-ship per the photo index. Nothing was downloaded or added to the repository; page renders
  were made in the session scratchpad from the local S001 PDF.
