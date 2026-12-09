# Review 02: magneto line inputs and model assumptions (independent QA critic)

- Date: 2026-12-09. Reviewer: QA critic (Opus, high effort). I did not build any of the reviewed work.
- Scope: the State B (14 men, chain at 44 in/min) inputs behind round 02 / CAL-02, plus the
  State A and March 1914 inputs where they bear on it. Commit reviewed: `700efc0` (sim inputs
  unchanged since `9b5ec66`).
- Rule I followed (guardrail 1): an input may change only on evidence about that input. Each
  finding argues from the input's own evidence. The KPI direction is stated separately and is
  never used as a reason. Where a sourced output figure appears, it appears only as context
  (section 4) and never to propose a value.
- I did not read `eval_private/` or any holdout file. I did not re-run the scorer (round 02
  output stands, `docs/qa/round-02.md`). I ran one read-only perturbation probe on copies
  of the parameter tables in my scratch directory, not under `sim/`, to measure what pitch
  and pace actually do. The results are in section 1.

## 1. Diagnosis first: what actually limits State B in the model (measured)

| Probe (seeds 1-5, check-1 protocol) | magneto_B units/shift | magneto_B_early | magneto_A |
|---|---|---|---|
| CAL-02 point (pace 0.75, spread 0.5), pitch 18 in | 883.4 | 984.4 | 1483.8 |
| same, pitch 16 in (follow tolerance = pitch) | 884.2 | 985.0 | - |
| pace 1.0, spread 0, pitch 18 in | 663.0 | 738.0 | 1168.0 |
| pace 1.0, spread 0, pitch 16 in | 663.0 | 739.0 | - |
| pace 1.0, spread 0, pitch 36 in | 587.0 | 587.0 | - |

Facts that follow from these runs and from the input tables alone:

1. **Pitch does not bind in round 02.** Going from 18 to 16 in changes State B by +0.8 units
   per shift (0.1 %). The chain cap at 18 in (44 x 480 / 18 = 1,173 per 8 h) is far above the
   simulated 883. `docs/status.md` names pitch as one of "two causes" of the miss. That is
   true only as a future ceiling, not for the round-02 result. The pitch would start to
   matter only if the largest station time fell below the slot time (24.5 s at 18 in).
2. **The binding constraint is work content per man.** With the inputs as committed, the
   average station content is 503.9 / 14 = **36.0 s per man per flywheel** (normal time).
   The chain offers a flywheel every 18 / 44 min = **24.5 s**. This compares two inputs
   with each other, no output involved. The 14-man inputs cannot be balanced on a chain
   at 44 in/min at any pitch of at least 16 in, under any station grouping, under any
   incomplete-work policy, and with one or two men per position, because the average
   alone is beyond the slot. Throughput at pace 1 is exactly 28,800 s / 43.4 s = 663: the
   bottleneck station sets it. For the 18-man line the average is 510.6 / 18 = 28.4 s.
3. **State A is consistent with the bottom-up content at normal pace.** At pace 1.0 and
   spread 0 the 1913 line gives 1,168 per 9 h. This is reported for context, not as a fit
   (section 4). So the bottom-up element tables are not grossly wrong for the 1913 line.
   The inconsistency is specific to 1914.

Consequence for the review: no change to pitch, grouping or the chain-stop rule can move the
round-02 State B result on its own. Only three things can: (a) total work content on the
1914 line, (b) state-specific performance, (c) what the sourced output actually measures.
The findings below are ranked with that in mind.

## 2. Input findings, ranked by how strongly the evidence supports changing the input

### F1. Lock-wiring of the magnet bolts (ops 25-26): evidence is against it. Medium.
- What the table says: ops 25-26, "lock-wire 8 drilled bolt heads, twist, cut", marked by
  the historian himself as "**Inf. only**". 20.4 s each in State A; State B station 13 is
  made of these two ops (42.3 s).
- Evidence for it: one dealer catalogue (S134, Lang's) describes the 1909-21 magnet bolt as
  "drilled head". No text describes wiring.
- Evidence against it, which I checked myself:
  - Pagé 1915 (S131, contemporary with State B), p.257: "To take the old magnets from the
    flywheel simply remove the cap screw and bronze screw which holds each in place." It
    says nothing about wire. Pagé does name "Lock Wire" elsewhere (driving-plate screw), so
    he labels lock wire where it exists.
  - Ford Service 1925 (S130) par.281: "chip off the ends of the 16 magnet clamp screws ...
    Run out the 16 magnet bolts and washers". Again there is no wire to cut. Par.285-287
    (assembly) mention none either.
- My judgement: the only evidence for this input is a drilled head, which has other
  explanations, while two service texts that describe removing these exact bolts are silent
  on wire. The evidence supports removing ops 25-26 or making them optional (kind `gap`).
- KPI direction: lowers work content in **all three** scenarios (about 41 s in State A,
  about 37 s plus handling in State B). It frees one State B station and needs a
  regrouping. Because it applies to 1913 and 1914 alike, it does not resolve the
  inconsistency between A and B.
- Would settle it: a 1913-1914 Ford parts price list (several are public domain) showing
  whether a "magnet bolt lock wire" part existed; a surviving 1913-14 flywheel; Ford
  Archives oral history (Klann reminiscences, see section 6).

### F2. Clamp-height gauge (op 27) and final inspection (op 28) on this line: weak to medium.
- Op 27 (20.3 s): the only source is S130 pars.316-317 (1925), which places the clamp check
  **after the transmission is completely assembled**. The historian's own scope finding
  (sec.1.1) is that the transmission was not built on this line in 1913 or early 1914. S001
  p.124 (May 1914 motor list, read on the page image) has op 64 "Wire coil and put in oil
  tube and clamp and **gauge coil**", 1 man, 38 s, on the motor line. The step the source
  describes therefore belongs downstream, and some gauging is visibly done there.
- Op 28 (12.3 s): inference only. S001 names no inspector among the 29 or the 14 magneto men
  (it does name the inspector explicitly on the piston line, p.109).
- Evidence supports moving op 27 off the line, or marking it as a gap, more than keeping it.
  Op 28 has no evidence either way.
- KPI direction: lower content in all states. In State B it shortens station 14 (39.0 s),
  which is also the bottleneck of the 18-man line.
- Would settle it: Engineering Magazine July 1914 photos (seq 581-583) for a gauge on the
  line; Klann reminiscences.

### F3. Flywheel rotations on the 1914 line (44 per flywheel, about 44 s): weak to medium, State B only.
- The table keeps all 44 "rotate flywheel 90 deg" elements (0.99 s each) in State B. In 1913
  only the far side was worked (S107 photo: bins on the near side, men only on the far
  side), so rotating each wheel to bring a new quadrant within reach is reasonable there.
- For 1914, two pieces of evidence point the other way:
  1. Photos: in the p.110 "Middle" view (intern render, brightened crop) men in light
     aprons and the two men with geared drivers face the camera from the far side, while
     dark-clad men with their backs to the camera lean over the line from the near side.
     In the p.109 "West End" view, men face each other across the work. Both sides were
     probably worked. Confidence is low to medium because the halftones are 150 ppi.
  2. Physics, unsourced: a flywheel pulled by a chain lug cannot be turned freely without
     disengaging it.
- If both sides were worked, each man reaches the near half of the circle and the rotations
  largely disappear. The historian already noted "both sides" more firmly than the table
  states (`magneto_estimates.md` sec.9 item 6) but did not carry it into the times.
- KPI direction: lowers State B and March 1914 content only, by up to about 44 s, and
  narrows the gap between A and B. This is the only state-specific content item I found
  with any evidence behind it.
- Would settle it: the July 1914 magazine halftones (sides worked, lug design).

### F4. MTM method: one-handed, sequential throughout; separate tightening pass for the brass screws. Weak to medium.
- Every composite element fetches parts one at a time with one hand. For example,
  magnet_set fetches the bolt, then the washer; clamp_screw fetches the clamp, then the
  screw. MTM-1's simultaneous-motion rules allow two-handed reach-grasp for easy cases
  (R-A/R-B with G1A or G5; G4 with practice). The 1913 photo shows men working with both
  hands. A trained MTM analyst would chart a two-handed method for a line job with
  thousands of cycles a day.
- S130 par.287 says "run the screws down ... Draw the brass screws and magnet bolts down
  tightly". It gives no reason to leave the brass screws loose and come back for a separate
  pass. Leaving the magnet bolts loose is justified by the polarity check (par.285-286);
  leaving the screws loose is not. Ops 21-22 add a second tool positioning per screw
  (M8B + P1NS, about 0.76 s x 16) and two tool pick-ups.
- KPI direction: lower content in all states, very roughly 10 to 40 s. It does not resolve
  the A/B inconsistency.
- Would settle it: a printed MTM-1 simultaneous-motion table (Maynard et al. 1948) applied by
  a second analyst blind to outputs.

### F5. MTM-1 unit values: three small errors. Strong for the correction, negligible effect.
Checked against the standard MTM-1 card from my own knowledge. **I did not have a printed
card either**, so a check against Maynard et al. 1948 or the MTM Association card is
still needed. All Reach, Grasp, Position, Release, Turn, Apply Pressure, Eye Focus, Body,
Side-Step and Crank values match. These do not:
- M4C: the card gives 8.0 TMU; the table uses 7.3, which is the M5A value. Used 16 times.
- M6C: the card gives 10.3 TMU; the table uses 9.5. Used 32 times (supports, lock-wire).
- Unload, about 47 lb in two hands = about 23.5 lb per hand: this falls in the 27.5-lb
  weight row (x1.28 + 9.1), not the 22.5-lb row (x1.22 + 7.4).
- KPI direction: about +1.5 s per flywheel in all states, so State B gets marginally worse.
  This does not affect the diagnosis.

### F6. Thread revolutions (12 per fastener, by fingers 2 + tool 10): no change supported.
- The arithmetic is right (24 tpi x 1/2 in = 12 rev). The 1/2-in engagement is unsourced
  for both fasteners. For the No.14-24 screw (0.242 in), usual practice in cast iron is
  1.5 to 2 x D = 0.36 to 0.48 in, or 9 to 12 rev. S001 (pp.278-279) gives drill and tap
  sizes but no depth. The historian's 9-18 range already covers this.
- Brace speed (10-in sweep, 14.4 TMU/rev, about 115 rpm) and the geared driver (6-in crank,
  12.7 TMU/rev, 3:1 assumed) are standard MTM crank values. The 3:1 ratio is unsourced but
  typical of period geared hand drivers.
- Comparable independent times exist. S001 p.124, May 1914, same department and date as
  State B, read on the page image: op 61 "Clean cylinder and put on head and gasket and
  drive 15 bolts", 2 men, 48 s; op 62 "Tighten 15 cylinder-head bolts and put in 4 bogus
  plugs", 1 man, 45 s, which is about 2.4 s per fastener against the table's 1.73 s
  `tighten`. **The same-plant, same-month actual times are slower than the MTM normal
  times, not faster.** This is evidence about the elements, not about magneto output. It
  does not support lowering the per-fastener times, and (section 3, M1) it argues against
  a 1914 performance far above MTM normal.

### F7. Pitch 18 in (range 16-36): the evidence does not support any specific value. Keep as `estimate`. The miss does not depend on it (section 1).
- **Flywheel diameter.** The 16-in OD is not established by the cited source. S135 Fig.4 is
  a drawing cropped at the top. I re-measured the same figure (native 463 x 599 px image
  from the PDF; scale from the 13 1/8-in circle, cross-checked with the 1.625 dimension):
  the 16-hole circle at hole A is about 13.5-14.1 in, which agrees with the historian. The
  outermost **visible** arc is r about 7.1-7.4 in, lower than the historian's 7.7-7.9 in.
  That arc sits only about 0.3 in outside the hole centres, so it is probably not the rim
  at all. Either way the drawing gives only a lower bound (about 14.5-15.8 in) and no upper
  bound. Pagé 1915, Good 1922 and Ford Service 1925 (all searched in full text) give no OD.
  A rough check on the 1913 NARA photo against head sizes gives 13-16 in, which is too
  uncertain to use. **The OD is unknown to about plus or minus 1 in.**
- **Touching on the chain.** This is not resolvable on any 1914 image the project has. In
  the "Middle" view the work surface is unreadable. In the "Eastern End" view one light,
  lumpy object (probably a flywheel) lies on the line near the east-end standard with no
  neighbour visible within roughly two diameters. That is weak evidence of gaps there, but
  it is the end of the line, where gaps are expected. On the 1913 hand slide the wheels
  touch (S107).
- **Carrier design.** S001 says only "the bottom line of the driving chain" (return strand
  below the rails, p.110) and "belt-driven to a worm shaft" (east end). It shows no lugs and
  describes none.
- **Is pitch = OD physically possible?** Yes, under two designs. (a) A lug or pin engages
  inside the wheel, for example the hub bore from below, so rims can touch. (b) Wheels ride
  on the chain strand between guide rails with no lugs between them and are loaded
  touching. A design with pusher dogs **between** wheels needs pitch of at least OD plus the
  dog thickness. S001's "holding the fast men back from pushing work on to those in
  advance" (p.114) is compatible with positive lugs or with touching wheels. It argues
  against a pure friction carrier with gaps, where a man could slide a wheel forward. The
  2-in dog adder is unsourced; so is the 36-in upper bound ("every other dog").
- **Coincidence noted for the audit.** 18 in at 44 in/min caps the line at 1,173 per 8 h,
  within 0.2 % of the March 1914 (18-man) output of 1,175. The stated derivation (16 + 2 in)
  is independent, and the value cannot help State B. I see no evidence of back-solving.
  The coincidence is one more reason to re-derive the pitch from a measurement rather than
  from a rule of thumb.
- KPI direction: none at the current station times (measured, section 1). If content falls
  enough for the chain to bind, a smaller pitch raises the State B and March 1914 ceilings.
- Would settle it: the July 1914 Engineering Magazine halftones (HathiTrust
  `mdp.39015011400986`, seq 581-583), ideally the original print. A full T-701 drawing
  (Benson Ford Research Center) or a measured surviving 1913-14 flywheel for the OD.

### F8. Geared drivers in 1914: keep. Weak support, consistent with the photos.
On the brightened p.110 crop, two far-side men hold vertical tools with box-shaped gear cases
at chest height, the same type as the tool standing on a flywheel in the 1913 photo. The
2.57 s vs 6.13 s run-down is the largest single state-specific difference in the tables
(about 20 % of the 1914 total). It rests on this one low-resolution photo, so the July 1914
halftones should also be checked for it.

### F9. Did the 14-man line do the same 29 operations? S001 gives no evidence of removed or pre-assembled work.
- Fastener count unchanged in 1914: the flywheel finishing operations S001 prints (pp.277-279,
  1914) still drill, counterbore and tap two sets of sixteen holes (3/8-24 and No.14-24). In
  1914 each flywheel still received 32 threaded fasteners.
- S001's own explanation of the 1913 to 1914 gain is performance, not content: "the
  magneto-assembling force had been improved by **substitutions and experience**" (p.114);
  "The chain drive ... hurrying the slow men, holding the fast men back" (p.114); line
  height, "A stooping posture very soon tires the workman, and greatly reduces his
  efficiency" (p.111).
- I found nothing in S001 about magnets pre-assembled with clamps, sub-assemblies fed in,
  or a man working more than one flywheel at once. S001 makes **no statement** about which
  side or sides of the magneto line were worked. I searched pp.109-115, p.140 and the full
  OCR for "both sides / each side": the only hits are the chassis line, piston bench and
  machining. The both-sides reading rests on the photos alone (F3).
- "At this end the old pipe construction yet remains in place" (p.109) suggests the 1914
  high line was rebuilt in place on the 1913 line. It points to continuity of location and
  length, not to a change in work content. The west-end photo shows men on both sides
  of a pipe stand with a tall light vertical object on the work. That is probably a geared
  driver standing on a flywheel, but I could not identify it.
- Conclusion: on S001's evidence the 29 operations' content stayed the same apart from F1
  to F4, and the gain is attributed to performance. No input change follows from S001
  beyond F1 to F4.

## 3. Model findings

### M1. One shared pace for 1913 and 1914 contradicts S001's own causal account, but the gap is too large for pace to plausibly explain.
- S001 names three effects that differ by state: line height (p.111), "substitutions and
  experience" (p.114) and chain pacing (p.114). The model has one generic pace for both
  states. The historian deliberately kept height and hurrying out of the times "as pace
  effects", and the model then has no place for a pace that depends on state. That is a
  structural gap.
- Size, for context only: to reach the sourced State B figure the model would need about
  0.60 of MTM normal time on average content, or 0.50 at the bottleneck, i.e. 1.7 to 2 x
  normal performance, sustained for 8 h. The CAL-02 bound of 0.75 (1.33 x) is already at
  the edge of time-study practice (`scorer/calibrate.ts` comment). The same-plant May 1914
  fastening times (F6) are slower than MTM normal. **The evidence does not support
  explaining the State B miss with performance.** A state-specific pace factor fitted on the
  State B target would be back-solving with one data point per state. It may be added only
  with a magnitude sourced outside these targets (for example, ergonomics data on working
  height). Otherwise the model should keep reporting the miss.

### M2. CAL-02 values are compensation artefacts. Do not carry them to the chassis line.
At the CAL-02 point the fit uses spread 0.5 to slow State A (throughput elasticity to spread
-0.08 in A, -0.01 in B) while pace 0.75 speeds up State B. As a result State A sits 25 %
too fast. These values say nothing about workers. D003(d) and D004(d) say the
worker-performance parameters are carried to the chassis lines unchanged. **Carrying CAL-02
forward would import this artefact into the holdout prediction.** Recommend a D-entry:
CAL-02 is "not converged" and is not carried forward until the magneto inputs are
re-reviewed and re-calibrated.

### M3. Chain stops on unfinished work (D007 c): not in S001; does not matter for the current miss.
S001 says the chain hurried the slow men and held back the fast ones (p.114), and that "the
time of transit past this station must be sufficient for good work and no more" (p.140). It
never says a chain was stopped. Drifting downstream into a neighbour's zone, or passing work
on, are equally compatible. With average content above the slot (section 1), every policy
fails: under pass-on the repair position is swamped, under drift men are swept off the end.
The policy will matter once content is close to the slot, and then together with spread
0.5, which makes stops frequent. Keep D007(c) as `estimate`, and run both policies once
content is revised.

### M4. Station grouping and one flywheel per man: reasonable as a model, but the 1914 structure was probably pairs.
The 14-station grouping minimises the largest station; its balance loss is
1 - 503.9 / (14 x 43.4) = 17 %. A real 1914 grouping could only be worse balanced. If both
sides were worked (F3), the natural structure is about 7 positions x 2 men facing each other
(`max_effective_men` = 2 already exists). That changes balance and rotations (F3) but not
total content. One flywheel per man at a time is right: a man working across several
pitches still spends the same time per flywheel.

### M5. S001's speed trials are weak, qualitative input-side evidence that the 1914 content per man is too high.
"5 feet per minute ... much too fast; 18 in ... much too slow; 44 in ... answered so well"
(pp.114, 140) describes whether the men could keep up. That is information about operation
time relative to speed, not an output figure. With any pitch of 16-20 in, the per-man cycle
was 16-20 s at 60 in/min, 22-27 s at 44 and 53-67 s at 18. The bottom-up per-man averages
(28 s for 18 men, 36 s for 14 men) would make 44 in/min "much too fast" as well. I rate this
weak, because "too fast" depends on the worst station and on unknown pitch. It should not
set any value. It points the same way as F1 to F4.

## 4. Context only (not for tuning): reasons to doubt that "14 men, 1,335 in 8 hours" is a normal full day on this line alone

1. **Physical compatibility with the sourced speed.** 1,335 units in 480 min at 44 in/min
   need an average spacing of no more than 15.8 in with the chain never stopping, i.e. wheels
   essentially touching and an OD of at most 15.8 in. If the OD is 16 in or more, a
   single-row line cannot meet 44 in/min and 1,335 per 8 h together. Either the figures
   belong to different moments (the foreman thought the speed "could now be increased"), or
   the count covers more than 8 h of chain time, or the OD is smaller. Under D004(a) this
   **must not** be used to set the pitch. It is a flag on the target.
2. **S001's line figures read as rates.** State A is literally a rate: "132 magneto assemblies
   per hour, or 1,188 per 9-hour day". S001 distinguishes "best" and "average" elsewhere
   (piston line, p.109: best 2,600, average 2,400 in 8 h) but not for the magneto. The
   1,335 is given as the improvement "160 in excess of previous performance". It may be a
   good-period rate, not a counted average day.
3. **Demand.** On 8 May 1914 the motor lines assembled 1,000 motors per 8 h (p.116). The
   later combined transmission-and-magneto line handled "1,000 ... per 8-hour day" (p.285
   caption). A magneto line making 1,335 per 8 h would out-produce its customer by a third
   unless it ran less than a full day or fed other demand.
4. **Upstream.** The flywheel finishing line made 460 per 8 h (p.279). Supply needs several
   finishing lines or shifts. This is not a doubt in itself, but it shows the 1914 picture
   is incomplete.
5. **Labour boundary.** "14 men" may exclude stock supply, flywheel loading and racking of
   finished assemblies. S001 states no boundary for the magneto line. For the chassis it
   counted carriers explicitly.
6. The 1913 NARA photo shows a second parallel line at left, unidentified. If more than one
   magneto line existed, the per-line reading of any figure changes. This is not settled.

None of this licenses an input change. It suggests the chief architect record in a D-entry
that the State B target may be a short-period rate, without weakening the scorer.

## 5. Leakage and process audit (guardrails 1 and 2)

| Check | Result |
|---|---|
| `fitted` values outside `worker_performance.json` | None (grep over `sim/params`, `sim/scenarios`) |
| Target values (1188, 1175, 1335, 13.17, 7.35, 5.03, 21.57, 24.51, 27.27, 132) in `sim/params`, `sim/scenarios`, `sim/src` | None (my grep; scorer scan 0 hits, round 02) |
| Output figure in a config quote | **One finding (minor, guardrail 1):** `magneto.B.crew.total` quote in `sim/params/magneto_B.json` contains "the production was 160 in excess of previous performance". 160 = 1,335 - 1,175 is an output increment. It is not a target value and not used by the sim, but it is output information in config. The same kind of quote was trimmed from `magneto_A.json` in `3076d03`. Trim it to the input part, and add the phrase (not the bare number) to `scorer/leakage_patterns.json`. |
| Estimates changed after commit `1a3eb48` (historian delivery, 22:35)? | No. `git diff 1a3eb48 HEAD` on `magneto_A/B.json` shows only the removed output quote and the sim engineer's added modelling entries (`aed4c91`: supply, follow tolerance, entry length, max effective men, B_early speed). Their notes derive from inputs only (for example 44 / 18 = 2.44 per min). |
| Historian's blind statement credible? | Yes. The State B estimate misses by 40-50 %, the opposite of a tuned value. The bench estimate (612 s) is left unreconciled with S001's 35-40 per 9 h. The grouping minimises the historian's own station times. The 18-in coincidence (F7) is noted. No sign of back-solving. |
| Unsourced or estimated inputs labelled as such? | Yes: pitch, the 2-in dog adder, zone length, line length, grouping, tool and rotations are all `estimate`, with reasoning. Two reasonings are thinner than the label suggests: the OD "15.5-16.5" range (F7) and lock-wiring (F1). |

## 6. Recommended actions

**Historian** (in order of value):
1. Re-examine ops 25-26 (lock wire) against period parts lists (Ford price lists of parts
   1913-1915) and the Pagé/Ford Service removal texts. Unless evidence for wiring turns up,
   change the kind to `gap` or remove the ops (F1).
2. Re-examine ops 27-28: the gauge source places the step after transmission assembly, and
   the motor line has "gauge coil" (F2).
3. Re-derive the 1914 station content for a both-sides structure if the photos support it
   (F3, M4). Then rotations, return walk and grouping change for 1914 only. Write down the
   evidence for both sides before touching any time.
4. Get the OD properly: full T-701 drawing (Benson Ford), a measured surviving flywheel, or
   a club measurement with provenance. Replace "16 in (15.5-16.5)" with the measured value
   and a defensible range. The cited drawing does not show the rim (F7).
5. Obtain the July 1914 Engineering Magazine halftones (seq 581-583) and the American
   Machinist 1913 Colvin articles. Look for the magneto line, pitch, lugs, sides and tools.
   Search the Ford Archives oral histories (William Klann reminiscences; Hounshell cites
   them on the first lines) for the 1913-14 station content.
6. Have a second analyst, blind to outputs, check the MTM tables with a printed card,
   including simultaneous-motion rules and the three value errors in F5 (F4, F5).
7. Extend the S001 motor-line comparison (pp.123-127, May 1914) to every fastening
   operation as an independent check of per-fastener element times (F6). Report it
   uncompared with the magneto outputs.

**Sim engineer** (in order of value):
1. Do not carry CAL-02 to any other line. Propose a D-entry marking it "not converged,
   compensating" (M2). Before the next calibration, add a diagnostic that reports each
   parameter's per-scenario pull, so compensation such as spread versus pace is visible.
2. Correct the round-02 diagnosis in the status text: pitch is not binding at the current
   inputs (measured, section 1). The binding quantity is per-man content relative to the
   slot. Add a pre-run input-only check to the scorer: average and maximum station content
   per man versus pitch / speed, printed for every paced scenario.
3. Trim the "160 in excess" quote and extend the leakage patterns (section 5).
4. When revised inputs arrive, run both incomplete-work policies (line stop and pass-on) and
   report them side by side. D007(c) is an assumption S001 does not state (M3).
5. Do not add a state-specific pace factor unless its magnitude comes from a source outside
   the magneto targets (M1).

## 7. What I did not finish or could not verify

- The MTM values were checked against my own knowledge of the standard card, not a printed
  copy.
- The flywheel OD remains unknown. A web search for it was blocked by a bot check; I did not
  try to get round it.
- The pitch could not be measured: 150-ppi halftones, the same limit the historian hit.
- I compared only motor ops 61-64 with the element times (and op 55 from the historian's
  reading). The full motor list was not tabulated.
- I did not re-run the scorer. The probe in section 1 used 5 seeds rather than 10, on copies
  of the tables.
