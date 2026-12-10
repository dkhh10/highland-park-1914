# Magneto line, State B: input audit (provenance, source arithmetic, chain ceiling)

Historian run, 2026-12-10. Read-only audit; no parameter, scenario or decision was edited.

**Blindness.** Not read: `scorer/targets*`, `eval_private/`, the per-KPI target columns of
`docs/qa/round-*.md`, D011's figures, `docs/research/kpi_evidence_magneto.md`. No simulation
was run. The output figures below are taken from the primary source itself (S001 page images,
re-read in this run), because the brief asks for the source's own men × hours ÷ units
arithmetic. They are used here only to test whether the sources agree with each other and with
the inputs. **None of them may be used to set an input** (guardrail 1; `params_schema.md` rule 2).
This note states no effect of any change on any score.

Read: `sim/params/magneto_B.json`, `magneto_A.json`, `worker_performance.json`, the `paramTables`
references in `magneto_stocks.json`; `sim/scenarios/magneto_A.json`, `magneto_B_early.json`,
`magneto_B.json`; `docs/decisions.md` D001, D003 to D010, D013, D018; `docs/sources.md` entries
S001, S106, S107, S120, S130, S133, S135, S144, S154; `docs/research/magneto.md`,
`magneto_estimates.md`, `magneto_inputs_review.md`, `flywheel_dimension.md`,
`d001_evidence.md` (rows X1, X2); S001 page images for leaves 132-135, 137-138, 159, 163
(printed pp.109-112, 114-115, 136, 140); American Machinist v.39 (1913) local OCR text for
Colvin, 21 Aug 1913 (S144).

## 0. Answer in brief

1. All 407.8 man-seconds of State B work per magneto are estimates (MTM-1 normal time, S133).
   No source gives a time for any magneto operation. Of the 70 parameters the State B scenario
   references, 5 are sourced, 5 are derived (from estimates), 57 are estimates and 3 are fitted.
2. S001's own arithmetic checks out on every dated configuration (29 men × 9 h ÷ 1,188 =
   13 min 11 s; 18 × 8 h ÷ 1,175 = 7.35 min; 14 × 8 h ÷ 1,335 = 5.03 min; "160 in excess",
   1,175 + 160 = 1,335, read on the page image; the OCR's "100" is wrong). The exception is the
   one-man bench: "35 to 40 per 9-hour day" gives 13.5 to 15.4 min, not "nearly 20 minutes".
3. The table's work content is 0.69 × the source's paid labour per unit for 1913 and
   0.94 × for 18 men, but **1.35 ×** for 14 men. Labour per unit includes all idle time, so
   work content can never exceed it. No grouping, sides, pitch or zone change can close this
   gap. Only the content, the pace of the men, the boundary of "14 men", or the 14-man figure
   itself can.
4. Even with every inferred step and overhead removed, the core elements alone (magnets,
   fastener starts, run-downs, spools, clamps and the tightening pass) come to 322 s, still
   above 302 s. S001's own motor-line shop times for May 1914 support those element times
   rather than shorter ones. So the gap is not one misread input. It is the level of the whole
   1913 element set, reused for 1914.
5. The 1914 table differs from the 1913 one only in method: a geared driver instead of a brace
   (an estimate from a photo), no push, and walk and pick-up overheads. S001 credits the
   1913-1914 gains to line height, "substitutions and experience", the men becoming
   "accustomed" and chain pacing. Ford 1922 credits them to height and "experimenting with the
   speed". None of these is an input in the model, and the sources give no magnitude for any of
   them.
6. State A fits at neutral pace for a structural reason. On a hand-pushed line of 29 unbalanced
   one-man operations, the line's pace is set by the single longest operation (4 brace
   run-downs, 26.6 s + 1.14 s push = 27.7 s). That is within 2 % of S001's 1913 interval of
   27.3 s, and the total work content is left with 31 % slack. So A validates one element (the
   brace run-down, which B does not use), not the content level that B depends on.
7. Chain ceiling from inputs: 44 in/min ÷ 18 in pitch = 146.7 per hour (1,173 per 8 h). At the
   16-in physical minimum it is 165.0 per hour (1,320 per 8 h). S001's 14-man figure needs at
   most 15.8 in of chain per unit at 44 in/min, below the estimated flywheel diameter. Two
   independent checks, content and chain, both fail on the same 14-man figure.
8. Dating: the text order on p.114 and Ford 1922 (7 to 5 min by "further experimenting with
   the speed") place 44 in/min with the 14-man configuration, after the trials. The 18-man
   figure's speed is unsourced (60 or 44 in/min; 18 in/min is ruled out by arithmetic). The
   18-man figure may even be the old low line ("had been improved", pluperfect).
9. Inputs only: S001's speed trials ("much too fast" at 60 in/min, "answered so well" at 44,
   "could now be increased") bound the longest station time t_max between p/60 and p/44
   minutes. That is 18.0 to 24.5 s for the 18-in pitch. In the table, 9 of the 14 stations
   exceed 24.5 s (largest 36.3 s). The tabled times and the tabled pitch therefore contradict
   S001's own account of the speed trials, without any output figure being used.
10. Proposals (section 6): three dating or text corrections, apply regardless of effect. Two
    source conflicts need a D-entry: which configuration the 14-man figure describes, and
    whether S001's speed-trial statements may serve as an input constraint. One modelling
    choice: whether a sourced 1914 performance mechanism may enter as an input. Genuine gaps:
    pitch, flywheel diameter, and any magnitude for posture, learning or pacing effects.

## 1. Provenance of the State B inputs (14-man scenario `magneto_B`)

| Input | Value | Kind, source, confidence | Comment |
|---|---|---|---|
| Chain speed `magneto.B.conveyor.speed` | 44 in/min | sourced, S001 p.114 (leaf 137) and p.140 (leaf 163), high | Value certain. **Dating is not:** `applies_from` "1914-03", but 44 was the *third* trial (section 5) |
| Shift `magneto.B.shift.hours_per_day` | 8 h | sourced, S001 p.114, p.60 (leaf 83), high | S001's 14- and 18-man figures are explicitly "in 8 hours" / "working 8 hours" (p.114-115, image). Unpaid meal break outside the 8 h (p.60) |
| Crew `magneto.B.crew.total` | 14 | sourced, S001 pp.114-115, medium (date) | **Not referenced by the scenario**: the 14 men enter only as 14 stations × `stNN.workers` = 1 (both estimates) |
| Stations, men per station | 14 × 1 | estimate (one man per station assumed) | No source on stations or men per station |
| Grouping `stations.grouping_14` | 26 ops into 14 | estimate, S133 method, low | Minimax rule (D007 a). Checked: each op appears exactly once, no overlap; same for `grouping_18` |
| Station times `magneto.B.st01..st14` | 407.8 s total; max 36.3 s | estimate, S133, low | Recomputed in this run from the composites in `magneto_estimates.md` §3.2 as revised by D009: all 14 reproduce to ±0.05 s |
| Work pitch `work.pitch` | 18 in | estimate, S135 (OD 16 in + 2 in dog), low | Not measurable on the scans; range 16-36 in |
| Zone length | 36 in | estimate (photo p.110), low | |
| Zone pitch | 47 in | derived from estimates (D018), low | |
| Line length | 60 ft | estimate, sized for 18 men one-sided, low | |
| Entry length, follow tolerance | 3 ft; 18 in | derived from estimates, low | |
| Sides `side_14` | all side 1 | estimate (D010 b), low | Sets the 35.6 s of re-presentations (below) |
| Run-down tool | geared driver, 3:1 | estimate (S001 p.110 photo), low | Gearing "assumed ... not measured" |
| Incomplete work | follow one pitch, then line stop | estimate (D007 c) | No source on stops |
| Supply (flywheels, parts) | ample by design | estimate (stocks table) | No source reports starving |
| Rework / repair | none | not modelled; no source | Gap |
| Allowance | 0 | fitted, CAL-04 | MTM times carry no allowance. Allowance is therefore applied **zero** times, not twice |
| Pace, spread | fitted | CAL-04 | |

Count over the 70 parameters the scenario resolves (56 `param` references plus 14 station
times): 5 sourced (chain speed, shift hours, and three stock facts: 16 magnets per set, one set
per tray, the replenishment priority rule), 5 derived (all derived from estimates or counts),
57 estimates, 3 fitted.

**Share of work content resting on estimates: 100 %** (407.8 of 407.8 man-s per unit). By
evidence class, recomputed from the station compositions:

| Block | Man-s per unit | Share | Step evidence (the time is an estimate in every row) |
|---|---|---|---|
| Place 16 magnets, washers, start 16 bolts (`magnet_set`) | 87.0 | 21.3 % | step documented (S130 1925, photo S107) |
| 32 run-downs, geared driver | 82.3 | 20.2 % | step documented (photos), tool and gearing estimated |
| 16 clamps, start 16 brass screws | 65.6 | 16.1 % | documented (S130 par.287, S107) |
| Tightening pass, 32 fasteners | 55.3 | 13.6 % | by analogy with the May 1914 motor line ops 61/62, 77/78 (separate tighten ops) |
| 16 spools | 31.9 | 7.8 % | documented (S130) |
| Re-presentations (rotations), one-sided | 35.6 | 8.7 % | inferred (D010 b baseline) |
| Return walks, 14 × 1.4 s | 19.6 | 4.8 % | inferred |
| Inspection | 8.4 | 2.0 % | inferred only |
| Tool pick-ups | 7.6 | 1.9 % | inferred |
| Load / unload | 5.2 / 5.0 | 2.5 % | inferred (who did it is unknown) |
| Polarity and align check | 4.4 | 1.1 % | 1925 service practice only; see P5 |

Core documented steps: 322.1 s (79 %). Inferred steps and overheads: 85.8 s (21 %).

## 2. Dated configurations in the sources, and what each implies (source arithmetic only)

Labour per unit = men × paid minutes ÷ units, S001's own "one man's time" (D001). Interval =
paid minutes ÷ units. All S001 figures were read on the page images in this run.

| # | Date (as sourced) | Configuration | Men | Hours | Output stated | S001's per-unit figure | Arithmetic (this run) | Source |
|---|---|---|---|---|---|---|---|---|
| C0 | before spring 1913 | one-man bench, "experienced men" | 1 per unit | 9 | "35 to 40 completed assemblies per 9-hour day" | "nearly 20 minutes" | 540 ÷ 40 = 13.5 min; 540 ÷ 35 = 15.4 min. **Inconsistent**: 20 min would mean 27 per day | S001 p.112 (leaf 135) |
| C1 | "about May 1, 1913" (p.112) / "About April 1, 1913" (p.136) | first sliding line, rails 8 in too low (27 in, derived), pushed by hand (inferred), pipe frame | 29 (29 operations) | 9 | "132 magneto assemblies per hour, or 1,188 per 9-hour day" | "13 minutes 10 seconds" | 29 × 540 ÷ 1,188 = 13.18 min = 790.9 s ✓; interval 27.3 s; 4.55 per man-hour | S001 p.112 (leaf 135), p.136 (leaf 159), p.111 (leaf 134) |
| C1' | Aug 1913 (article date) | magnet and coil making, not the assembly line | - | "per day" (shift count not stated) | "13,000 to 15,000 magnets per day"; coils "32 windings for each magneto, or about 25,000 per day" | - | ÷ 16 magnets = 813 to 938 sets per day; 25,000 ÷ 32 = 781 per day. Supply rate, not line capacity; unclear whether one or two shifts | S144, AM v.39 p.311 and p.313 (local OCR; p.313 also seen on image by an earlier run) |
| - | Sept 1913 | **no figure** | between 29 and 18 (inferred) | 9 | - | - | gap | - |
| - | Jan 1914 (secondary) | 8-hour day | | 8 | | | S001 says only "had been shortened to 8 hours" by about 1 March | S001 p.114 |
| C2 | "about March 1, 1914" ("At that time") | new high line (35 in) with chain drive; or (reading R2) the old line just before the change | 18 | 8 | "1,175 magnetos in 8 hours" | "a little more than 7 minutes" | 18 × 480 ÷ 1,175 = 7.35 min = 441.2 s ✓; interval 24.5 s; 8.16 per man-hour | S001 p.114 (leaf 137) |
| C3 | undated, between about 1 March and about 8 May 1914 | chain-speed trials: 60 in/min "much too fast"; 18 in/min "much too slow"; 44 in/min "yet in use, though the foreman believes it could now be increased to advantage" | not stated | - | - | - | - | S001 p.114 (leaf 137); p.140 (leaf 163): "The third guess, 44 inches per minute, answered so well that it is yet retained." |
| C4 | "As soon as the men became accustomed", before the chapter (about 8 May 1914) | same high chain line, 4 men "taken out of the line" | 14 | 8 | "160 in excess of previous performance; 14 men working 8 hours assembled 1,335 magnetos" | "5 minutes of one man's time" | 14 × 480 ÷ 1,335 = 5.03 min = 302.0 s ✓; 1,175 + 160 = 1,335 ✓; interval 21.6 s; 11.92 per man-hour | S001 pp.114-115 (leaves 137-138) |
| C5 | mid/late 1914 (page also dates a chute "August, 1914") | combined transmission-and-magneto line, 98 lb per assembly | not stated | 8 | "1,000 are handled per 8-hour day" | - | different product; not comparable | S001 p.285 caption (leaf 308), p.284 (leaf 307), via `magneto.md` §2 (not re-read in this run) |

Secondary restatement: Ford & Crowther 1922 (S120, public domain): "thirty-five to forty pieces
in a nine-hour day, or about twenty minutes", then "thirteen minutes, ten seconds"; "Then we
raised the height of the line eight inches—this was in 1914—and cut the time to seven minutes.
Further experimenting with the speed that the work should move at cut the time down to five
minutes." The quote is from `d001_evidence.md` row X1, recording a full-text read of Gutenberg
#7213 in an earlier run. **It was not re-fetched in this run.** Hounshell 1984 (copyrighted;
not quoted here) restates the 14-man figure as man-minutes (row X2).

Internal consistency, summarised:
- C1, C2 and C4 each reproduce their stated "one man's time" to within rounding, and C2 and C4
  agree with each other through "160 in excess". No misprint was found in these three.
- C0 contradicts itself (13.5-15.4 min against "nearly 20"). S001's claimed saving ("nearly
  7 minutes ... more than one-third") holds only against 20 min. Against its own 35-40 per day,
  the first line saved 2 to 15 %. Ford 1922 repeats both numbers.
- Output per man-hour: 4.4 to 3.9 (bench), 4.55 (C1), 8.16 (C2), 11.92 (C4). In both 1914
  steps the gain comes **without any stated change of operations or tools**. Under C2 the
  stated causes are "substitutions and experience" plus height (Ford 1922). Under C4 they are
  "accustomed" plus chain pacing ("hurrying the slow men"), and per Ford 1922 the speed
  experiments.
- C4 against S001's own chain speed: 44 in/min × 480 min = 21,120 in of chain per shift, and
  21,120 ÷ 1,335 = **15.8 in per magneto**, with the chain never stopping. That is below the
  estimated flywheel outside diameter (16 in, S135; "perhaps 18 in", S154), and the flywheels
  ride flat in one file (1913 photo S107; the 1914 carriage is not visible). C2 needs at most
  18.0 in. Already noted in D008 (c) and D010 (a). Restated here because it bears on dating
  (section 5).

## 3. Work content: the table against the source arithmetic

| Configuration | Table work content (man-s per unit, MTM normal, no allowance) | Source labour per unit (man-s, all paid time) | Ratio table ÷ source | Table: largest station | Source interval |
|---|---|---|---|---|---|
| Bench C0 | 515.4 (`magneto.A.prior_bench.work_content_s`) | 810 to 926 (or 1,200 at "20 min") | 0.43 to 0.64 | - | - |
| State A, C1 | 510.8 ops + 28 × 1.14 push = 542.7 | 790.9 | 0.686 | 27.7 s (26.6 + push) | 27.3 s |
| B_early, C2 | 416.7 | 441.2 | 0.944 | 31.7 s | 24.5 s |
| State B, C4 | 407.8 | 302.0 | **1.350** | 36.3 s | 21.6 s |

Readings (arithmetic, no simulation):

1. **Bound independent of the allocation.** Paid labour per unit includes all idle, blocked and
   waiting time, so work content ≤ labour per unit at the table's pace. For C4 the table
   exceeds the bound by 105.8 man-s (26 % of the table). No grouping, side assignment, pitch,
   zone layout, alternation between men or stop policy can fit 407.8 s of work into 302 paid
   man-seconds. Only four things can: the content, the men's pace relative to MTM normal, a
   boundary in which some content is done by men outside the 14, or an error in the C4 figure.
2. **The trend diverges.** From C1 to C4 the source's labour per unit falls by a factor of 2.62
   (791 to 302 s). The table's content falls by a factor of 1.33 (543 to 408 s). The divergence
   is almost all in C2 to C4: the source falls 32 % on the same line, while the table's content
   falls 2 % (regrouping only).
3. **Removing the inferred items does not close the gap.** Without all inferred steps and
   overheads (85.8 s: rotations, walks, pick-ups, inspection, align check, load, unload) the core
   documented steps still total 322.1 s, above 302.0 s before any idle. The gap therefore sits
   in the level of the core element times or counts, or in pace, or in the source figure. It
   does not sit in the inferred steps.
4. **Same-plant cross-check.** S001's motor-line list (May 1914, pp.118-127, shop times) was
   compared in `magneto_inputs_review.md` §6. The plant's own fastening times are equal to or
   slower than the MTM elements (head-bolt tightening about 2.4 s per action against 1.73 s).
   Per fastener position (32 per magneto), the C4 figure allows 9.4 man-s **including all idle
   time and every part handled**. The motor line's drive-plus-tighten of a head bolt alone
   (ops 61 + 62) comes to at most 8.8 man-s. So the C4 figure requires magneto men to have
   worked faster per fastener than the motor-line men of the same month, with almost no idle
   time. This cross-check uses sourced shop times (inputs of another line) and a sourced output.
   It argues that the elements are not too slow. It cannot by itself decide whether C4 or the
   method assumption is at fault.
5. **The candidates named in the brief, one by one:**
   - *1913 times reused in 1914*: **yes, and this is the main structural point.** The 1914
     stations are the 1913 composites, with run-downs changed from brace (6.13 s) to geared
     driver (2.57 s; −114 s over 32 fasteners, itself an estimate), the push removed, and walk
     and pick-up added. Every mechanism the sources name for the 1914 gain (height, experience,
     substitution of men, chain pacing, becoming "accustomed") is excluded from the times by
     design (`magneto_estimates.md` §4: "pace effects and stay out of the times") and goes into
     the one shared pace factor (D004 d, D008 d).
   - *Walking or fetching the moving line removed*: the push is already removed. Bin fetches
     (part of `magnet_set` and `clamp_screw`) are kept unchanged from 1913, with the bins
     "carried over" as an estimate. No 1914 source on parts presentation.
   - *Allowance applied twice*: no. The allowance is 0 and the times carry none.
   - *Overlapping work in the grouping*: no. Checked, each op appears once.
   - *Shift length*: no. 8 h is explicit for C2 and C4; the scenario uses 8 h.
   - *Output per 8 or 9 hours*: explicit. C1 is per 9-hour day; C2 and C4 per 8 hours.
   - *Boundary of "14 men"*: possible but small. Load, unload and inspection, the only steps
     plausibly done by others (truckers, inspectors), total about 19 s plus their rotations,
     far short of 106 s. S001 counts the inspector among the "7 men" of the piston line
     (p.109), which argues for the inspector being inside the count.

## 4. State A: same provenance, different test

State A has the same provenance: all 29 operation times are estimates (S133), and so are the
push time, spacing and buffer. Sourced are 29 men, 29 operations (medium; spring 1913, not
September) and the 9-hour day. Why A fits at neutral pace while B does not, on input
arithmetic alone:

- **What sets the pace.** On the hand-pushed line with one flywheel of buffer between men, the
  slowest single operation paces the line. Its longest reconstructed operations are op10 and
  op17-20 (4 brace run-downs + 1 rotation + tool, 26.6 s) plus the push (1.14 s) = 27.7 s,
  against S001's 1913 interval of 27.3 s. The labour figure then follows automatically
  (29 × interval). A's total content (543 s) is not tested at all: it could change by about a
  quarter without moving A's bottleneck, as long as the longest operation stays near 27 s.
- **What A validates.** One element (`rundown_brace`, 6.13 s per fastener) and the
  29-operation split rule (D009 e, a modelling choice that decides which operation is longest).
  B uses neither: its run-downs use the geared-driver element (an estimate), and its 14 stations
  are balanced (mean 29.1 s, max 36.3 s), so B tests the **sum** of all elements.
- **What couples the stations.** A has buffers and a free-flow line. B has a rigid chain with
  the line-stop rule (D007 c, an estimate), so every station's scatter couples into the line.
  This structural asymmetry has no source either way.

Consequence for the holdout concern: a pace fitted jointly on A and B reconciles an A test of
one 1913 element with a B test of the whole 1914 sum. It is not a measure of worker pace in
any sourced sense.

## 5. Chain speed, pitch and the ceiling

Ceiling (inputs only) = speed ÷ pitch: 44 in/min with an 18-in pitch gives 146.7 per hour
(1,173 per 8 h); with 16 in, 165.0 per hour (1,320 per 8 h); with 20 in (the D013 sensitivity),
132.0 per hour (1,056); with 36 in, 73.3 per hour.

**Inputs-only conflict, no output used.** The chain presents a flywheel every
pitch ÷ speed = 24.5 s (18-in pitch). The table has 9 of 14 stations above 24.5 s (st01, st05,
st06, st09 to st14). The 14-station mean of 29.1 s also exceeds it. S001's speed narrative gives
a sourced bound on the station times relative to the pitch:
- 60 in/min was "much too fast". S001 p.140 defines the criterion: "the time of transit past
  this station must be sufficient for good work and no more". So at 60 in/min the longest
  station did not fit: t_max > p/60 min.
- 44 in/min "answered so well" and "could now be increased to advantage": t_max ≤ p/44 min,
  with slack.
- Hence p (in) < t_max (s) ≤ 1.364 p. For p = 18 in: 18.0 s < t_max ≤ 24.5 s. The table has
  t_max = 36.3 s, consistent only with p between 26.6 and 36.3 in.

So the tabled pitch (18 in) and the tabled times cannot both be right. Inputs alone do not say
which: the 16-36 in pitch range allows a long pitch (for example every other dog occupied).
Caveat: S001 does not say which crew (18 or 14) ran the trials.

**Which configuration owns 44 in/min.** On p.114 the order is: installation and 18 men
("At that time"), then the three trials with 44 "yet in use", then "As soon as the men became
accustomed ... 4 men were taken out ... 14 men". Ford 1922 places the 7-minute figure at the
height change and the 5-minute figure after "further experimenting with the speed". The
reading best supported is that 44 in/min is the speed of the 14-man configuration (C4), set
after the trials and still in use at writing (p.140, written later, still says "yet retained").
For the 18-man figure (C2) the speed is not sourced. 18 in/min is excluded by arithmetic: it
caps the line at 540 per 8 h even at a 16-in pitch, below 1,175. Remaining options are 60 or
44 in/min. Under reading R2 ("had been improved by substitutions and experience", pluperfect)
the 18 men may even be the old low hand-pushed line just before the change. Ford 1922 argues
against R2 by tying 7 minutes to the raised line. Confidence that 44 belongs to C4: medium-high.
That it also applies to C2: low (D007 b already marks the B_early speed as an estimate).

**The residual source conflict.** If 44 in/min ran with 14 men for the whole 8 hours, then
1,335 needs at most 15.8 in of chain per unit, less than any estimated flywheel diameter.
Readings: (i) the 14-man output came after a speed increase that the text did not record (the
foreman "believes it could now be increased"; Ford's "further experimenting"); (ii) the
flywheel is smaller than 15.8 in, or was carried other than flat in one file (no evidence;
`flywheel_dimension.md` found no dimensioned source); (iii) the figure is a best day, rounded
or misprinted (but it agrees with "160 in excess"). If one also takes the S001 output figures
as a consistency check (not as an input source), a long pitch becomes impossible at 44 in/min
(C2 needs ≤ 18.0 in, C4 ≤ 15.8 in). That would point at the station times as the inputs in
conflict. This is a decision for the chief architect, because it uses outputs to choose which
input to re-examine.

## 6. Proposals

Type: **C** = correction of a misreading, misdating or stale text (apply regardless of effect);
**M** = modelling choice (needs a D-entry); **G** = genuine gap (only an estimate or new
evidence can fill it).

| # | Type | Proposal | Source passage |
|---|---|---|---|
| P1 | C | Re-date `magneto.B.conveyor.speed`: it is the third trial, valid from the end of the trials (undated, after about 1914-03-01) to at least the writing (about 1914-05-08). Not "from 1914-03". Add to the notes that the text order and Ford 1922 tie it to the 14-man configuration | S001 p.114 (leaf 137): "the third trial was 44 inches per minute ... and is yet in use"; p.140 (leaf 163); S120 ch. V |
| P2 | C | Add reading R2 to `magneto.B.crew.total_at_install` (18 men possibly on the old low line, "had been improved", pluperfect), with Ford 1922 as the evidence for R1. Record that 18 in/min is excluded for C2 by arithmetic, and that C2's speed (60 or 44) is unsourced | S001 p.114: "At that time the magneto-assembling force had been improved by substitutions and experience, and 18 men were assembling ..."; S120 |
| P3 | C | `magneto.A.magnet.supply_form` and `magneto.B.magnet.supply_form` still read "boards ... S130 (1925)", although D013 (F2) adopted the sourced trays (S144 p.313), which `magneto_stocks.json` already carries. Stale text; no element time depends on it | S144, AM 21 Aug 1913 p.313: "placed in trays ... each tray holding a set of magnets for one motor" |
| P4 | M | Decide whether S001's speed-trial statements are an admissible **input constraint** linking pitch and the longest station time (p < t_max ≤ 1.364 p, s and in). It uses no output. As tabled, the inputs violate it (section 5). The decision must say which side gives (times or pitch) and on what evidence | S001 p.114; p.140: "the time of transit past this station must be sufficient for good work and no more" |
| P5 | M | Re-examine the on-line polarity and align check (op06; 4.4 s plus re-presentations on st05). Its only source is 1925 service practice. In 1913 the factory delivered magnets polarity-ordered in trays "kept in this position until they are assembled" | S130 pars.283, 286 against S144 p.313 |
| P6 | M | Record a D-entry on the C4 conflict (section 5). Two readings: (i) C4 describes the line after an unrecorded speed increase above 44 in/min; (ii) C4 at 44 in/min, implying a pitch ≤ 15.8 in or a figure that is not comparable. State which configuration State B represents for the input set (speed, crew) and keep the other as a sensitivity. Do not adjust any value to fit C4 | S001 pp.114-115; S120; D008 (c), D010 (a) |
| P7 | M | Decide whether a sourced 1914 **performance mechanism** (height, experience and substitution, pacing) may enter as a per-state input. S001 states the mechanisms explicitly but gives no magnitude, so any value needs an outside published source fixed before a run (D008 d). It must never be sized from C2 or C4. If not allowed, record that the model structurally cannot represent the sources' explanation of the 1914 gain, and that a shared pace will absorb it | S001 p.111 (leaf 134): "A stooping posture very soon tires the workman, and greatly reduces his efficiency"; p.112: "any stoop being now well known to cause a marked reduction in the worker's output"; p.114: "hurrying the slow men"; "As soon as the men became accustomed" |
| P8 | M | Re-examine the 1914 method assumptions that carry the most content: (a) the separate tightening pass for all 32 fasteners (55.3 s; evidence is by analogy with the motor line); (b) finger-starting every bolt and screw before the driver; (c) bin fetches with a handful of 4 from bins "carried over" from 1913. Change only on magneto-specific evidence (the S106 photographs under the committed protocol) | `magneto_estimates.md` §3.1-3.2, §8 items 2 and 4; `magneto_inputs_review.md` §4, §6 |
| P9 | G | Pitch and flywheel outside diameter: unchanged gaps. Only S106 seq 581-583 (protocol committed), a dimensioned T-701/3269C drawing (Benson Ford Research Center) or a measured surviving flywheel can settle them | `flywheel_dimension.md`; `protocol_em_july1914_photos.md` |
| P10 | G | September 1913 crew (between 29 and 18) and any magneto figure dated September 1913: none found. Colvin, Aug 1913 (S144) gives magnet and coil production rates only | S001 p.114 ("had been improved"); S144 p.311, p.313 |

## 7. Conflicts for the chief architect (both readings, no choice made)

1. **C0 bench, "nearly 20 minutes" against "35 to 40 per 9-hour day"** (S001 p.112; repeated
   by S120). 13.5-15.4 min against 20 min. Already in D001 as "not usable as a target"; no
   input depends on it.
2. **C4 against chain speed and flywheel size** (section 5). Reading (i): a speed increase
   after the text. Reading (ii): 44 in/min, implying ≤ 15.8 in per unit. Evidence for (i):
   S001 p.114 (foreman), S120. For (ii): S001 p.114 "yet in use" and p.140 "yet retained".
3. **C2 on which line** (R1 new high chain line; R2 old low line). R1: S001 "At that time"
   after the installation sentence; S120 (height to 7 min). R2: the pluperfect "had been
   improved by substitutions and experience".
4. **Line start date**: "about May 1, 1913" (p.112) against "About April 1, 1913" (p.136,
   S120). Known; no State B input depends on it.
5. **Element times against C4**: S133 elements, supported by S001's own May 1914 motor-line
   shop times, against the C4 figure, which allows 9.4 man-s per fastener position including
   idle time.

## 8. Not done or not verified

- Ford 1922 (S120) was not re-read in this run; its wording is taken from `d001_evidence.md`.
- The S001 p.285 caption (C5) was not re-read on the image in this run.
- No simulation was run and no score was looked at. Nothing here says what a change would do
  to any KPI.
- The local American Machinist 1914 texts (v.40, v.41) contain no magneto-assembly passage
  (searched "magneto" with assembl/line/men/chain/minute). The Engineering Magazine July 1914
  pages (S106) are still not held.
- No web request was made.

## Rights

S001 (1915), S120 (1922), S144 and S154 (1913): US public domain; short quotes given. S130
(1925): public domain. S133/S149 MTM card values: copyrighted card, numbers cited as facts.
Hounshell 1984: copyrighted, cited, not quoted. No image was copied or saved.
