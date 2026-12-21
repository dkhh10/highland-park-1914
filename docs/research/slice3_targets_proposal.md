# Slice 3 targets proposal: motor, transmission and piston-and-rod outputs

Author: historian (slice-3 run), 2026-12-20. For Dennis and the chief architect. **These are
outputs. None of them is, or may be, in `sim/`.** Adding any of them to `scorer/targets.json` is
Dennis's decision. Inputs are in `sim/params/motor_A.json`, `motor_B.json`,
`transmission_A.json`, `transmission_B.json`; the research behind both is
`docs/research/slice3_inputs.md` (conflict ids C-M1 to C-M13 refer to its section 8).

Metric definitions follow D001 (labour minutes per unit = paid worker-minutes of the workers
assigned, idle time included, divided by units completed; "one man's time" in S001). The boundary
of every staffing count below is **not stated** by its source (which men of the motor department
are counted). No chassis-line figure is in this file.

## 1. Figures found (verbatim where quoted; page images unless marked)

### 1.1 Motor assembly

| # | Date | Figure | Source | Notes |
|---|---|---|---|---|
| T1 | October 1913 | "9,900 labor hours were required to assemble 1,000 motors in one day, which gives 9 hours 54 minutes = 594 minutes for each motor assembled" | S001 p.103 (leaf 126) | Bench method. 9,900 h = 1,100 men x 9 h |
| T2 | October 1913 | "Motor assembling on separate benches gave, in October, 1913, 1,100 men working 9 hours to assemble 1,000 motors." | S001 p.116 (leaf 139) | Same fact as T1 |
| T3 | November 1913 | "In November, 1913, it took nearly 594 minutes of one man's time to assemble one motor." | S001 p.116 (leaf 139) | Month conflicts with T1/T2 (C-M5). Full-length ways were first tried in November 1913 |
| T4 | 4 May 1914 | "1,003 motors, chain-driven on rails, were assembled with 3,976 labor hours, or 238,560 minutes = 237 minutes and 52 seconds time for each motor-assembly completed" | S001 p.103 (leaf 126) | Arithmetic gives 237 min 51 s (238,560 / 1,003 = 237.85 min): a 1-s rounding slip. Saving "356 minutes 8 seconds = 5 hours and 56 minutes" against 594 |
| T5 | 8 May 1914 | "now, May 8, 1914, 472 men working 8 hours assemble 1,000 motors" and "Now, one motor is assembled in 226 minutes of one man's time" | S001 p.116 (leaf 139) | 472 x 480 / 1,000 = 226.6 min. `periodicals.md` C3 had "about 230" from OCR; the image reads **226** |
| T6 | Oct 1913 / May 1914 | "In October, 1913, 594 minutes were required to assemble a Ford motor. In May, 1914, 237 minutes only were needed" | S106 July 1914 p.507 (HathiTrust OCR, quoted in `periodicals.md`) | Not image-verified |
| T7 | March 1914 | "In March, 1914, 500 men were assembling 1,000 Ford motors per day--the same job that a year and a half previously took 1,100 men" | S106 May 1914 p.203 (HathiTrust OCR snippet, read 2026-12-20) | 8-h day: 500 x 480 / 1,000 = 240 min (derived). Puts the 1,100 men about autumn 1912, not October 1913 (C-M4) |
| T8 | June 1914 | the repair group copes "when as many as 1,100 motors per day are being turned out" | S001 p.132 (leaf 155) | A peak or capacity remark, not a measured day. Not proposed as a target |
| T9 | 1916 | before the line about 1,100 employees, 9-hour day, 1,000 motors; "Today ... about 1,000 men are assembling more than 2,000 motors in an 8-hour day" | S147 p.21 | Post-State B (architecture.md section 8). Not usable for A or B |

### 1.2 Transmission cover

| # | Date | Figure | Source | Notes |
|---|---|---|---|---|
| T10 | before June 1913 | "One man assembling the entire transmission cover produced from 20 to 30 assemblies per 9-hour day, 18 minutes for each one." | S001 p.115 (leaf 138) | 540 / 30 = 18 min, 540 / 20 = 27 min: the "18 minutes" is the best end of the range. Before the June 1913 split, so not State A |
| T11 | "present time" (mid-1914) | "23 men, each working one of the 23 operations for 8 hours, complete 1,200 transmission assemblies, which gives 9 minutes 12 seconds for each assembly" | S001 p.115 (leaf 138) | 23 x 480 / 1,200 = 9.2 min: consistent. Dated to the writing (8-hour day, printed July 1914), used for April 1914 |

### 1.3 Transmission and magneto line (late 1914)

| # | Date | Figure | Source | Notes |
|---|---|---|---|---|
| T12 | late 1914 | "Each assembly weighs 98 lbs., 1,000 are handled per 8-hour day" | S001 p.285 caption (leaf 308); S106 v.48 p.351 | After State B; the weight is used as an input, the count is not |

### 1.4 Piston-and-rod bench

| # | Date | Figure | Source | Notes |
|---|---|---|---|---|
| T13 | old style (State A, D199) | "Time 3 minutes and 5 seconds; no inspection; 14 men on one bench. Average production per man, 175 pistons and rods assembled in 9 hours working time." | S001 p.108 (leaf 131); also p.106 | 540 / 175 = 3.09 min: the time is the output arithmetic |
| T14 | new style (State B) | "The best time record for 7 men, 6 assemblers and 1 inspector, is 2,600 piston and rod assemblies turned out in 8 hours, equal to one assembly in 77 1/13 seconds of one man's time. Average time, 2,400 assemblies in 8 hours, with 7 men, gives one assembly in 84 seconds of one man's time" | S001 p.109 (leaf 132) | 7 x 28,800 / 2,600 = 77 7/13 s, not 77 1/13: a small misprint. 7 x 28,800 / 2,400 = 84 s: consistent |
| T15 | new style | "now 14 men assemble 4,000 pistons and connecting-rods in one 8-hour day" | S001 p.105 (leaf 128; image read 2026-12-19 for `piston_bench_count.md`, not re-read in this run) | Two 7-man benches at T14's average would make 4,800: T15 and T14 disagree by 17 % |

### 1.5 Block test

No output figure is printed for the block test (the 19 blocks, the 3-5 min run and the 4 repair
men are inputs). Fault or rework shares: none printed.

## 2. Proposed targets

| Line, state | Metric | Proposed value | Alternatives | Basis and caveats |
|---|---|---|---|---|
| Motor, A | labour min per motor | **594** | - | T1/T2 (October 1913, one month after State A, bench method as in the tables). The T3 November date and T7's "a year and a half previously" are the conflict C-M4/C-M5; I propose S001 p.103/p.116's October reading |
| Motor, A | motors per 9-h day | **1,000** | - | T1/T2. Note the 1913 plant ran two 9-hour shifts (S148); S001 does not say whether "in one day" is one shift; with "1,100 men working 9 hours" it reads as one 9-h period |
| Motor, B | labour min per motor | **238** (T4, 4 May 1914) | 226 (T5, 8 May), 240 (T7, March 1914, derived) | T4 has the most precise arithmetic (1,003 motors, 3,976 h). T7 is nearest to April but OCR-only and round. Proposed tolerance band: wide enough to cover 226-240, since the three readings differ and the staffing boundary is unknown |
| Motor, B | motors per 8-h day (two lines) | **1,000** | 1,003 (4 May) | T4, T5, T7 agree to 0.3 % |
| Transmission cover, B | labour min per cover | **9.2** | - | T11; mid-1914, one month or more after April 1914 |
| Transmission cover, B | covers per 8-h day | **1,200** | - | T11 |
| Transmission cover, A | - | none | - | No figure exists for September 1913 (T10 is before the June 1913 split) |
| Piston and rod, A | labour s per assembly | **185** (3 min 5 s) | - | T13 |
| Piston and rod, B | labour s per assembly | **84** (average) | 77.5 (best record) | T14 average; T15 conflicts (C-M5 style) |
| Block test | - | none | - | No output printed |

Suggested scoring: motor labour per motor and motors per day as the slice-3 headline pair
(check 1 style, per state); transmission cover and piston bench as secondary lines where a figure
exists. Because no slice-3 input has been fitted on these figures, slice 3 could also serve as a
second prediction test (like check 2) using the worker parameters carried from slice 1; that is
Dennis's call.

## 3. Pre-registration notes (written before any slice-3 run)

1. **Work content against labour (C-M6).** Summing men x time over the printed motor list (85
   entries; op 27 at 1 man x 160 s; op 66 left out, men not printed; op 70 at 0.5 man) gives
   5,314.5 man-seconds, **88.6 man-minutes per motor**, against 226-238 min of labour per motor
   in May 1914. The list omits pushing, handling, waiting, the piston-and-rod bench, the
   transmission and cover jobs, the block test and any carriers, or its time column means
   something other than read. No input was changed because of this. A sim built on the list will
   land far below the labour figure unless staffing (472 or 500 men) is an input; how positions
   are staffed is decision C-M3.
2. **State A.** The 1913 work content is an estimate (1914 times as a lower bound, plus an
   optional walking share from the piston bench, C-M7). A State A miss is expected and is the
   finding, not a reason to tune.
3. **Date mismatches.** All State B motor figures are dated March-May 1914, State A's October
   1913: the same one-month gap the chassis states carry.
4. **Boundary.** None of S001, S106 or S147 says which men the motor staffing counts include
   (piston bench, cam-shaft and timing benches, test blocks, repairs, carriers, foremen). The
   scorer should state the boundary it uses; I propose: all men on ops 1-84 including the
   cam-shaft and timing benches and the piston-and-rod bench; block-test men reported separately.
