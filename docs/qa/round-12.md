# QA round 12: scorer output

- Commit: `591db31de9f725f1bd4ca0a7382137e2894bc4aa` (working tree had uncommitted changes)
- Date: 2026-12-15T02:24:09.478Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score -- --round` (scorer v0.5). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-08, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.variability.spread` = 0.5 (CAL-08, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.allowance.share` = 0 (CAL-08, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 82.4 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 99.7 | PASS | 1 failure line(s), see below |
| 4 | Lifelike visuals | 14.4 | FAIL | photo rubric 1.97 (8 photos), tour rubric 2.29 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 33.3 | FAIL | 2 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **71.6** | |  |
| | Leakage scan (part of check 7) | 0 hit(s) | PASS | 0 allowlisted hit(s) |

## Check 1: historical fit

Average 82.4, minimum 62.1. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.

| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |
|---|---|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 1484.00..1490.00 | 2.38 | 25.2 % | 62.1 |  |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 min | 10.53 | 10.51..10.55 | 0.02 | 20.0 % | 74.9 |  |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 s | 21.79 | 21.74..21.83 | 0.03 | 20.1 % | 74.7 |  |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 units per 8-h shift | 1107.70 | 1097.00..1120.00 | 6.15 | 17.0 % | 82.4 |  |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 min | 6.07 | 6.00..6.13 | 0.03 | 20.6 % | 73.5 |  |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 s | 26.00 | 25.71..26.25 | 0.14 | 20.5 % | 73.6 |  |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 units per 8-h shift | 1261.50 | 1256.00..1265.00 | 2.80 | 7.4 % | 100.0 |  |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 min | 6.85 | 6.83..6.88 | 0.02 | 6.8 % | 100.0 |  |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 s | 22.83 | 22.77..22.93 | 0.05 | 6.9 % | 100.0 |  |

**magneto_A** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.66 min, p90 17.18 min, WIP 45.87, workers assigned 29, bottleneck magneto.A.st20.

**magneto_B** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 18.74 min, p90 19.33 min, WIP 43.26, workers assigned 14, bottleneck magneto.B.s10.

**magneto_B_early** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.48 min, p90 16.77 min, WIP 43.30, workers assigned 18, bottleneck magneto.B_early.s12.

Where the paid time goes in the measured shift (share of assigned worker-time over all stations, mean over seeds; reported, not scored):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1107.7 | 78.3 % | 0.0 % | 21.7 % | 0.0 % | 0.0 % | 721.3 | 12.8 % | 1970.4 | magneto.B.s10 |
| magneto_B_early | 1261.5 | 70.6 % | 0.0 % | 29.4 % | 0.0 % | 0.0 % | 62.0 | 0.7 % | 681.6 | magneto.B_early.s12 |

### Information, not scored: check 1 at neutral pace

The same protocol and formula with the worker pace factor at 1.00 (operation times as the tables state them; fitted value 0.75), spread and allowance as fitted. Average 60.4, minimum 0.0: would FAIL the check-1 rule. Shows how much of check 1 the fitted pace carries.

| Target | Scenario | KPI | Target value | Sim mean at pace 1.0 | Deviation | Score |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 | 1115.50 | 6.1 % | 100.0 |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 | 14.04 | 6.6 % | 100.0 |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 | 29.05 | 6.5 % | 100.0 |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 | 830.80 | 37.8 % | 30.6 |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 | 8.09 | 60.8 % | 0.0 |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 | 34.67 | 60.7 % | 0.0 |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 | 954.70 | 18.7 % | 78.1 |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 | 9.05 | 23.1 % | 67.2 |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 | 30.17 | 23.1 % | 67.3 |

## Check 2: holdout prediction

judge only: chassis targets live outside the builders' reach (D003); not run by builders

## Check 3: causal plausibility

| Scenario | bottleneck | little | conservation | monotonicity_worker | monotonicity_supply | determinism_node | determinism_browser |
|---|---|---|---|---|---|---|---|
| magneto_A | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| magneto_B | 93.3 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| magneto_B_early | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| **mean** | 97.8 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |

Pass rule: every subtest >= 90 in every scenario. Little's law is tested over a window of 10 measured shifts after the warm-up (edge bias about lead time / window). Browser parity: the same scenario, seed and commands run headless in Node and in a real browser Web Worker (Vite bundle of sim/worker, Playwright); state hashes at every checkpoint, the final KPI report, the event stream (count and digest) and a snapshot/restore replay must all be identical, else 0.

Browser used for parity: playwright channel chrome 158.0.8127.108 (Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36).

WebKit parity also run (a scenario scores 100 only if both engines match Node): playwright webkit (cached build webkit-2359; playwright-core expects webkit-2388) 27.2 (Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15).

| Scenario | Seed | Checkpoints equal | KPI report equal | Events (Node / browser) | Snapshot replay equal |
|---|---|---|---|---|---|
| magneto_A | 1 | 8 of 8 | yes | 1094246 / 1094246 (same digest) | yes |
| magneto_B | 1 | 8 of 8 | yes | 216458 / 216458 (same digest) | yes |
| magneto_B_early | 1 | 8 of 8 | yes | 275862 / 275862 (same digest) | yes |

Causal arm of the bottleneck subtest (QA round 04 C7): relieve the bottleneck the detector names (seed 1) and compare mean units per shift over all seeds (common random numbers). It counts as one more prediction on lines that are not transport-capped; a paced line whose mean output reaches 99 % of the chain's slot rate (shift x speed / pitch) is transport-capped and reported here only. v0.4 (QA round 05 N4.7): "raised" needs a gain above run-to-run noise, the larger seed-to-seed standard deviation of units per shift of the base and the relieved runs.

| Scenario | Named bottleneck | Relief | Chain cap (units/shift) | Capped | Units/shift before | After relief | Gain | Noise threshold (seed SD) | Raised | Counted |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | magneto.A.st20 (station) | operations of magneto.A.st20 at 1/1.5 of their time | no chain | no | 1487.10 | 1514.50 | 27.40 | 3.24 | yes | yes |
| magneto_B | magneto.B.s10 (station) | operations of magneto.B.s10 at 1/1.5 of their time | 1270.0 (magneto.B.line) | no | 1107.70 | 1114.80 | 7.10 | 8.32 | NO | yes |
| magneto_B_early | magneto.B_early.s12 (station) | operations of magneto.B_early.s12 at 1/1.5 of their time | 1270.0 (magneto.B.line) | yes | 1261.50 | 1269.10 | 7.60 | 2.80 | yes | no (reported separately) |

Paired view of the same runs (v0.5, QA round 06 N9.7; information only, the noise rule above stays the gate): per seed, units per shift of the base and the relieved run share the seed, so the per-seed difference removes the variation they have in common. Paired t = mean difference / (SD of differences / sqrt(n)), df = n - 1, one-sided p for "relief raises output".

| Scenario | Seeds | Base units per seed | Relieved units per seed | Difference per seed | Mean difference | SD of differences | Paired t | df | One-sided p |
|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1,2,3,4,5,6,7,8,9,10 | 1489, 1485, 1489, 1489, 1490, 1485, 1484, 1489, 1487, 1484 | 1519, 1515, 1517, 1516, 1516, 1515, 1510, 1514, 1515, 1508 | 30, 30, 28, 27, 26, 30, 26, 25, 28, 24 | 27.40 | 2.17 | 39.92 | 9 | 9.7e-12 |
| magneto_B | 1,2,3,4,5,6,7,8,9,10 | 1109, 1114, 1108, 1104, 1120, 1109, 1105, 1105, 1097, 1106 | 1116, 1129, 1113, 1109, 1123, 1119, 1111, 1114, 1098, 1116 | 7, 15, 5, 5, 3, 10, 6, 9, 1, 10 | 7.10 | 4.04 | 5.56 | 9 | 0.0002 |
| magneto_B_early | 1,2,3,4,5,6,7,8,9,10 | 1256, 1263, 1264, 1263, 1260, 1265, 1264, 1260, 1261, 1259 | 1270, 1269, 1270, 1268, 1270, 1270, 1269, 1269, 1268, 1268 | 14, 6, 6, 5, 10, 5, 5, 9, 7, 9 | 7.60 | 2.91 | 8.25 | 9 | 8.7e-6 |

Failures:

- magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018

## Check 4: Lifelike visuals

photo rubric 1.97 (8 photos), tour rubric 2.29 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.97 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.29 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 12; before picking had opened only renders/round-12/blind/P01..P08.png (no round-12 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the key); no tone statistics run before the picks; had read round-11.md (with its picks and per-view notes), round-11.visual.json, status.md last blocks and D063, D093, D102, D108-D119 describing the renders in words and figures; picks recorded in docs/qa/round-12.picks.md and committed (591db31) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. P05 leaned on round 11's words for the R002 pair. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-12/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-12/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-12/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-12/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-12/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-12/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-12/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-12/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-12/tour/W01_A_t1800_colour.png | 3840 | 2.33 |
| W02 | renders/round-12/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-12/tour/W03_A_t1800_colour.png | 3840 | 2.17 |
| W04 | renders/round-12/tour/W04_A_t1800_colour.png | 3840 | 2.25 |
| W05 | renders/round-12/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-12/tour/W06_B_t1800_colour.png | 3840 | 2.42 |
| W07 | renders/round-12/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-12/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-12/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-12/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 238230876a (modified tracked files): 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 12; before picking had opened only renders/round-12/blind/P01..P08.png (no round-12 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the key); no tone statistics run before the picks; had read round-11.md (with its picks and per-view notes), round-11.visual.json, status.md last blocks and D063, D093, D102, D108-D119 describing the renders in words and figures; picks recorded in docs/qa/round-12.picks.md and committed (591db31) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. P05 leaned on round 11's words for the R002 pair., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R111 | right | 0.95 | right | no |
| P02 | R112 | left | 0.95 | left | no |
| P03 | R110 | left | 0.96 | left | no |
| P04 | R108 | left | 0.95 | left | no |
| P05 | R002 | left | 0.85 | left | no |
| P06 | R001 | left | 0.99 | left | no |
| P07 | R003 | right | 0.93 | right | no |
| P08 | R004 | right | 0.92 | right | no |

Not met:

- photo rubric >= 3.5: 1.97
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.29
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `d0c1b936-88ea-4520-b6f2-6771ac720906` in this invocation (commit 591db31de9, 153 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 12 ms after the first view (first view 3740 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 0.998 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.0 s (wall): proxies max 0, held max 0 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.748; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 147; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.2 % / 62.5 %; operations completed 25 / 27; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29016400: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29166100: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29016400: report window 28800000-29016400, units 8 (headless seed 1: 8 since the origin, 1074 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58464" ms left after the play check; resolved  |

KPI panel rows that changed against the no-change run after 2 simulated minutes (what-if capabilities; C4d and C4e pass on these rows, QA round 04 C5):

- C4a: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total, kpi-interval.window, kpi-interval.total, kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-units.window, kpi-units.total, kpi-workers.window, kpi-workers.total, kpi-bottleneck.window, kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.total, kpi-parts-stock-magneto.B.s10.trough.magnet_clamp.window, kpi-parts-stock-magneto.B.s10.trough.magnet_clamp.total, kpi-parts-stock-magneto.B.s10.trough.clamp_screw.window, kpi-parts-stock-magneto.B.s10.trough.clamp_screw.total, kpi-parts-stock-magneto.B.rack.finished.window, kpi-parts-stock-magneto.B.rack.finished.total, kpi-parts-arrived-magneto.B.rack.finished.window, kpi-parts-arrived-magneto.B.rack.finished.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s05, kpi-station-magneto.B.s06, kpi-station-magneto.B.s07, kpi-station-magneto.B.s08, kpi-station-magneto.B.s10, kpi-station-magneto.B.s12, kpi-station-magneto.B.s13, kpi-station-magneto.B.s14
- C4b: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03
- C4c: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s05, kpi-station-magneto.B.s07, kpi-station-magneto.B.s08, kpi-station-magneto.B.s13, kpi-station-magneto.B.s14
- C4d: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s08.trough.magnet_support.window, kpi-parts-stock-magneto.B.s08.trough.magnet_support.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s05, kpi-station-magneto.B.s08
- C4e: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magneto.B.s01.tray.magnets.window, kpi-parts-arrived-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01
- C4f: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.total, kpi-parts-stock-magneto.B.s08.trough.magnet_support.window, kpi-parts-stock-magneto.B.s08.trough.magnet_support.total, kpi-station-magneto.B.s08, kpi-station-magneto.B.new1

C4d and C4e, flow or supply effect (v0.5): flow = a throughput, WIP, lead-time, interval or labour-per-unit row moved by more than seed noise (sample SD of that panel figure over the scorer's seeds in the no-change run of the same protocol, headless); other rows alone are a supply effect only (the capability passes, excellent is withheld).

**C4d: supply effect only.** Evidence: recorded values (panel values recorded by the capability script); seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10. Supply rows that changed: kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s02.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s08.trough.magnet_support.window, kpi-parts-stock-magneto.B.s08.trough.magnet_support.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s05, kpi-station-magneto.B.s08.

| Flow row | Before | After | Change | Seed noise (SD) | Beyond noise | Mean change over seeds |
|---|---|---|---|---|---|---|
| kpi-throughput-hour.window | 132 | 132 | 0 | 4.427 | no | -3.6 |
| kpi-throughput-hour.total | 67.5 | 67.5 | 0 | 1.811 | no | -1.125 |
| kpi-throughput-shift.window | 1056 | 1056 | 0 | 35.418 | no | -28.8 |
| kpi-throughput-shift.total | 540 | 540 | 0 | 14.491 | no | -9 |
| kpi-units.window | 22 | 22 | 0 | 0.738 | no | -0.6 |
| kpi-units.total | 36 | 36 | 0 | 0.966 | no | -0.6 |
| kpi-wip.window | 43.249 | 43.245 | -0.004 | 0.008 | no | -0.008 |
| kpi-wip.total | 32.434 | 32.432 | -0.001 | 0.018 | no | -0.003 |
| kpi-lead-mean.window | 17.679 | 17.679 | 0 | 0.317 | no | -0.016 |
| kpi-lead-mean.total | 17.37 | 17.37 | 0 | 0.282 | no | -0.017 |
| kpi-lead-p90.window | 18.33 | 18.33 | 0 | 0.373 | no | -0.025 |
| kpi-lead-p90.total | 18.189 | 18.189 | 0 | 0.393 | no | -0.032 |
| kpi-interval.window | 27.273 | 27.273 | 0 | 0.843 | no | 0.724 |
| kpi-interval.total | 53.333 | 53.333 | 0 | 1.406 | no | 0.944 |
| kpi-labour.window | 6.364 | 6.364 | 0 | 0.197 | no | 0.169 |
| kpi-labour.total | 12.444 | 12.444 | 0 | 0.328 | no | 0.22 |

**C4e: supply effect only.** Evidence: recorded values (panel values recorded by the capability script); seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, t0 per seed 63.0, 63.0, 62.0, 63.0, 62.0, 63.0, 63.0, 63.0, 63.0, 64.0 min. Supply rows that changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magneto.B.s01.tray.magnets.window, kpi-parts-arrived-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01.

No flow row changed in the browser run or on average over the seeds.

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 6 of 3358, max frame 133.30 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

2 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `82eac8cf-21e9-4ae6-a8e3-d9ffafff8a89`, idle: peak competing load 2.33 cores, mean 1.40 (threshold 4 cores in any 5 s interval, 34 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 53993083 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 99 %, mean 87.7 % over 34 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: mediaanalysisd (up to 1.04 cores, 21 interval(s)), ghostty (up to 0.11 cores, 34 interval(s)), runningboardd (up to 0.08 cores, 34 interval(s)), WindowServer (up to 0.08 cores, 34 interval(s)), loginwindow (up to 0.05 cores, 2 interval(s)), NordVPN (up to 0.04 cores, 1 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1200 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 59.52 fps | mean of the slowest 1 % of 1200 frames; 99th-percentile figure 59.52 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | not measured | 2.98 s | max(ready 2976, first frame 2977, world built 705) ms; 13583279 bytes before the view, minimum wire time 2173 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted |
| total download streamed progressively | NO | 27721465 bytes after the first view | 13583279 bytes before the first view, 41304744 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 680 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 680 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 680 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 517 | 1111935 |
| webgpu medium | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 496 | 985847 |
| webgpu low | 60x | 1201 | 59.88 | 59.52 | 59.52 | 16.80 | 193 | 563375 |
| webgl2 medium | 60x | 1199 | 59.88 | 51.11 | 59.52 | 33.40 | 503 | 998887 |
| webgpu high | 1000x | 601 | 59.88 | 59.52 | 59.52 | 16.80 | 516 | 1113211 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu medium | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu low | 60x | 1201 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgl2 medium | 60x | 1199 | 2 | 33.4 / 33.4 / 33.4 | 32 / 32 / 32 | 550 / 550 / 550 | 0 | 0 | 396, 428 |
| webgpu high | 1000x | 601 | 0 | n/a | n/a | n/a | 0 | 0 |  |

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (121 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S336, S337, S338, S343, S346: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6402 numbers in world/layout/*.json: sourced 838 (13.1 %), estimate 5564 (86.9 %; 1572 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 86.9 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 481 files; 0 allowlisted hits)

Scanned: sim/, ui/, world/, assets/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 38 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, 0 entries.


Fitted values (D007 d): `worker.both.pace.factor` = 0.75 (CAL-08, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.variability.spread` = 0.5 (CAL-08, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.allowance.share` = 0 (CAL-08, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d).

## Sensitivity (information only, not scored)

Declared alternatives (scenario field `sensitivity`, tables under sim/params/sensitivity/), run with the check-1 protocol (seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; warm-up shift, one measured shift). Never part of any score; the baseline is what check 1 scores.

### magneto_B: magneto_B.one_side

Basis: D022 (2026-12-10): both-sides working became the baseline on the three 1914 plates (R002, R003, R004); one-sided working, the D010 (b) baseline, is kept as a declared sensitivity, reported next to the baseline every round.

Tables replaced: `magneto_B.json` -> `sensitivity/magneto_B_onesided.json`.

Entries changed: 38 (`magneto.B.op_all.time_s` 380 -> 407.8; `magneto.B.st01.time_s` 28.4 -> 29.4; `magneto.B.st02.time_s` 23.2 -> 24.1; `magneto.B.st03.time_s` 23.2 -> 24.1; `magneto.B.st04.time_s` 23.2 -> 24.1; `magneto.B.st05.time_s` 29.4 -> 33.4; `magneto.B.st06.time_s` 23 -> 25; `magneto.B.st07.time_s` 17.3 -> 19.3; `magneto.B.st08.time_s` 17.3 -> 19.3; `magneto.B.st09.time_s` 34.2 -> 36.2; `magneto.B.st10.time_s` 34.2 -> 36.2; `magneto.B.st11.time_s` 34.3 -> 36.3; `magneto.B.st12.time_s` 28.7 -> 30.7; `magneto.B.st13.time_s` 32.1 -> 34.1; `magneto.B.st14.time_s` 31.6 -> 35.6; `magneto.B.stations.side_14` [1,1,2,2,1,2,1,2,1,2,1,1,1,2] -> [1,1,1,1,1,1,1,1,1,1,1,1,1,1]; `magneto.B.workers.side_of_line` "both_sides" -> "one_side"; `magneto.B_early.station.s01.time_s` 28.4 -> 29.4; `magneto.B_early.station.s02.time_s` 23.2 -> 24.1; `magneto.B_early.station.s03.time_s` 23.2 -> 24.1; ... 18 more).

| KPI | Baseline mean (min..max) | Sensitivity mean (min..max) | Target | Baseline deviation | Sensitivity deviation |
|---|---|---|---|---|---|
| units per shift | 1107.70 (1097.00..1120.00) | 1045.50 (1038.00..1054.00) | 1335 units per 8-h shift | 17.0 % | 21.7 % |
| labour min per unit | 6.07 (6.00..6.13) | 6.43 (6.38..6.47) | 5.03 min | 20.6 % | 27.8 % |
| interval (s) | 26.00 (25.71..26.25) | 27.55 (27.32..27.75) | 21.57 s | 20.5 % | 27.7 % |
| lead time mean (min) | 18.74 (18.52..18.92) | 19.85 (19.69..19.99) | no target | n/a | n/a |
| WIP mean | 43.26 (43.26..43.26) | 43.26 (43.24..43.29) | no target | n/a | n/a |

### magneto_B_early: magneto_B_early.speed60

Basis: D019 item 1: the chain speed of the 18-man line is unsourced; baseline magneto.B_early.conveyor.speed (estimate) against the first trial speed (S001 p.114, p.140). Unscored, reported next to the baseline.

Tables replaced: `magneto_B.json` -> `sensitivity/magneto_B_early_speed60.json`.

Entries changed: 1 (`magneto.B_early.conveyor.speed` 44 -> 60).

| KPI | Baseline mean (min..max) | Sensitivity mean (min..max) | Target | Baseline deviation | Sensitivity deviation |
|---|---|---|---|---|---|
| units per shift | 1261.50 (1256.00..1265.00) | 1272.70 (1263.00..1285.00) | 1175 units per 8-h shift | 7.4 % | 8.3 % |
| labour min per unit | 6.85 (6.83..6.88) | 6.79 (6.72..6.84) | 7.35 min | 6.8 % | 7.6 % |
| interval (s) | 22.83 (22.77..22.93) | 22.63 (22.41..22.80) | 24.51 s | 6.9 % | 7.7 % |
| lead time mean (min) | 16.48 (16.43..16.54) | 16.37 (16.22..16.51) | no target | n/a | n/a |
| WIP mean | 43.30 (43.30..43.30) | 43.43 (43.38..43.46) | no target | n/a | n/a |

### magneto_B_early: magneto_B_early.one_side

Basis: D022 (2026-12-10): one-sided working (D010 b) as a declared sensitivity of the both-sides baseline; all men on side 1, every re-presentation charged, grouping by the D007 (a) rule under one-sided times. Unscored, reported next to the baseline.

Tables replaced: `magneto_B.json` -> `sensitivity/magneto_B_onesided.json`.

Entries changed: 38 (`magneto.B.op_all.time_s` 380 -> 407.8; `magneto.B.st01.time_s` 28.4 -> 29.4; `magneto.B.st02.time_s` 23.2 -> 24.1; `magneto.B.st03.time_s` 23.2 -> 24.1; `magneto.B.st04.time_s` 23.2 -> 24.1; `magneto.B.st05.time_s` 29.4 -> 33.4; `magneto.B.st06.time_s` 23 -> 25; `magneto.B.st07.time_s` 17.3 -> 19.3; `magneto.B.st08.time_s` 17.3 -> 19.3; `magneto.B.st09.time_s` 34.2 -> 36.2; `magneto.B.st10.time_s` 34.2 -> 36.2; `magneto.B.st11.time_s` 34.3 -> 36.3; `magneto.B.st12.time_s` 28.7 -> 30.7; `magneto.B.st13.time_s` 32.1 -> 34.1; `magneto.B.st14.time_s` 31.6 -> 35.6; `magneto.B.stations.side_14` [1,1,2,2,1,2,1,2,1,2,1,1,1,2] -> [1,1,1,1,1,1,1,1,1,1,1,1,1,1]; `magneto.B.workers.side_of_line` "both_sides" -> "one_side"; `magneto.B_early.station.s01.time_s` 28.4 -> 29.4; `magneto.B_early.station.s02.time_s` 23.2 -> 24.1; `magneto.B_early.station.s03.time_s` 23.2 -> 24.1; ... 18 more).

| KPI | Baseline mean (min..max) | Sensitivity mean (min..max) | Target | Baseline deviation | Sensitivity deviation |
|---|---|---|---|---|---|
| units per shift | 1261.50 (1256.00..1265.00) | 1205.40 (1192.00..1213.00) | 1175 units per 8-h shift | 7.4 % | 2.6 % |
| labour min per unit | 6.85 (6.83..6.88) | 7.17 (7.12..7.25) | 7.35 min | 6.8 % | 2.5 % |
| interval (s) | 22.83 (22.77..22.93) | 23.89 (23.74..24.16) | 24.51 s | 6.9 % | 2.5 % |
| lead time mean (min) | 16.48 (16.43..16.54) | 17.24 (17.12..17.42) | no target | n/a | n/a |
| WIP mean | 43.30 (43.30..43.30) | 43.29 (43.28..43.30) | no target | n/a | n/a |

## Diagnostics (information only, not scored)

### Input consistency of paced lines (inputs only, no simulation)

Slot = pitch / speed, the time between units the chain presents. Work content = sum of the nominal operation times (pace 1) of the line's work stations. A ratio above 1 means the inputs cannot be balanced at that speed and pitch: the chain must stop, or work must leave unfinished. "At pace" multiplies by the scenario's worker pace factor (an input; see the header if it is fitted).

| Scenario | Transport | Slot (s) | Men | Work content (s/unit) | Per man (s) | Per man / slot | At pace | Largest station (s) | Largest / slot | At pace |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_B | magneto.B.line | 22.68 | 14 | 380.1 | 27.2 | 1.20 | 0.90 (x0.75) | magneto.B.s11: 34.3 (1 eff. men) | 1.51 | 1.13 |
| magneto_B_early | magneto.B.line | 22.68 | 18 | 386.9 | 21.5 | 0.95 | 0.71 (x0.75) | magneto.B_early.s12: 30.2 (1 eff. men) | 1.33 | 1.00 |

### Incomplete-work policies side by side (check-1 protocol, mean over seeds)

The scenario's own setting is marked. A policy needing structure the scenario does not declare is not available; the scorer does not invent it.

| Scenario | Policy | Units/shift | Labour min/unit | Chain stopped | Line stops | Follow events | Incomplete events | Units repaired |
|---|---|---|---|---|---|---|---|---|
| magneto_B | line_stop | 1097.1 | 6.13 | 13.6 % | 786.5 | 0.0 | 786.5 | 0.0 |
| magneto_B | follow, then line_stop (scenario) | 1107.7 | 6.07 | 12.8 % | 721.3 | 1970.4 | 721.3 | 0.0 |
| magneto_B | pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B | follow, then pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B_early | line_stop | 1250.3 | 6.91 | 1.6 % | 148.0 | 0.0 | 148.0 | 0.0 |
| magneto_B_early | follow, then line_stop (scenario) | 1261.5 | 6.85 | 0.7 % | 62.0 | 681.6 | 62.0 | 0.0 |
| magneto_B_early | pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B_early | follow, then pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |

### Attribution of world layout values (world/layout/*.json)

Each number in a layout file counted under its nearest attribution ("source" on an enclosing object, "src" to a provenance entry, a sibling "<key>_src", or v0.5 per-item photo provenance: resolving photo ids + confidence + a reason, read as an estimate). A source counts only if every id resolves in docs/sources.md; "estimate" and "derived" are estimates. Shares over one fixed denominator (all numbers), so adding unattributed numbers can only raise the unattributed and not-sourced shares. Unattributed numbers are a failure line of check 7 (v0.5). Parameter references are covered by check 7.

| File | Numbers | Sourced | Estimate (of which photo provenance) | Unattributed (of which unresolved) | Sourced share | Estimate share | Unattributed share | Not sourced (estimate + unattributed) |
|---|---|---|---|---|---|---|---|---|
| anim_map.json | 54 | 0 | 54 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| background_se.json | 1572 | 0 | 1572 (1572) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| chassis_B.json | 70 | 42 | 28 (0) | 0 (0) | 60.0 % | 40.0 % | 0.0 % | 40.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 11 | 0 | 11 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 409 | 211 | 198 (0) | 0 (0) | 51.6 % | 48.4 % | 0.0 % | 48.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 516 | 399 | 117 (0) | 0 (0) | 77.3 % | 22.7 % | 0.0 % | 22.7 % |
| **all** | 6402 | 838 | 5564 (1572) | 0 (0) | 13.1 % | 86.9 % | 0.0 % | 86.9 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.97
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.29
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: load.first (first interactive view <= 8 s at 50 Mbit/s) not met: 2.98 s; max(ready 2976, first frame 2977, world built 705) ms; 13583279 bytes before the view, minimum wire time 2173 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted
- Check 6: load.progressive (total download streamed progressively) not met: 27721465 bytes after the first view; 13583279 bytes before the first view, 41304744 by the end of the progressive load
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 680 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 680 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-15. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/research/kpi_evidence_chassis.md`, `docs/research/d001_evidence.md` or `docs/predictions/`, and I did not open the July 1914 magneto photographs. No web request, no download, no Blender. All scored renders are of `2382308` (head of `main` at the start); the scorer header names `591db31`, my commit of the picks file (docs only).

**Working tree.** 13 tracked files under `renders/dev/fe/slice2b/` were modified before I started (not mine). The renders therefore record `treeClean: false` ("238230876a (modified tracked files): 18" above); none of those files is a build input. `npm run score -- --round` refused the dirty tree on its first start (exit 1, nothing measured). I backed the 13 files up to my scratchpad, stashed them with `git stash push -- <those 13 paths>`, ran the scorer, then `git stash pop`; all 13 files are back byte-identical (SHA-1 checked). They are not in my commit. The untracked `sash_*.png` files there were never touched.

Method, as in round 11:
1. Machine before measuring (`ps` by CPU, 02:03 UTC): runningboardd 14 %, ghostty 12 %, WindowServer 6 %, searchpartyd, two `claude` processes, Messages, VS Code helpers, each under 2 %; Brave (not ours), the Vite server on 5391 and the process on 7265 (not ours) idle; an iOS Simulator runtime idle; load average 2.6. Before the scored run (02:17 UTC): **mediaanalysisd at 78 to 100 % of one core** (a macOS photo-analysis daemon, not ours, not stopped) and ANECompilerService 22 %. Nothing else of the project ran: no agent, no Blender.
2. `npm run check:perf -- --round 12 --json docs/qa/round-12.perf.standalone.raw.json` (peak competing 2.28 cores, mean 0.64), then `npm run check:ui -- --round 12 --skip-build --json docs/qa/round-12.ui.standalone.json` (13 of 13). The scorer overwrote `round-12.perf.raw.json` and `round-12.ui.json` with its own runs.
3. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu) and the ten waypoints (colour, 3840 px) with `npm run render`, plus critic-only colour R001, R004, R108 and the two round-11 close poses, without opening any image.
4. `npm run blind:pairs -- --round 12 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-12/blind/P01..P08.png`, wrote and committed `docs/qa/round-12.picks.md` (591db31) before opening anything else.
5. Scored the matched views on sheets of plate crop | round-11 render | round-12 render (scratchpad, not in the repo; plates are reference only). Round-11 tour PNGs are not on disk (gitignored), so the tour is scored against round 11's notes and committed crops, as round 11 did against round 10. To stop this recurring I committed half-size JPEG copies of the round-12 tour beside the gitignored PNGs (`renders/round-12/tour/*_half.jpg`, 2.5 MB), as the `.gitignore` comment describes; round 11 had not.
6. `scorer/ui/tone_stats.ts` on the round-12 renders (`renders/round-12/critic/tone_stats_round12.json`, `tone_r11_r12.txt`).
7. Wrote `round-12.visual.json`, ran `npm run score -- --round` (exit 0, about 7 min), read the key only through the scorer's table.
8. After the scorer, unscored slice 2 views (N6).

### N1. Round 11 against round 12, as measured

| Check | R11 (scored) | R12 (scored) | Change |
|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (magneto byte-identical; CAL-08 still NOT CONVERGED, all three on bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32, eighth round |
| 4 Visuals | 13.7 (photo 1.85, tour 2.28, fool 0 of 8) | **14.4** (photo 1.97, tour 2.29, fool 0 of 8) | **+0.7** |
| 5 Interaction | 100, not excellent; 4 of 3137 > 100 ms, max 150.0 ms | **100, not excellent; 6 of 3358 > 100 ms, max 133.3 ms** (last 600) | score 0; standalone 6 of 3365 incl. loads, **0 excluding loads** |
| 6 Performance | 66.7 (4 of 6) | **33.3 (2 of 6)** | **-33.4: both load budgets now fail** (N2) |
| 7 Sourcing | 100 | **100** | 0; items 705 -> 896; leakage 0 in 481 files (375) |
| **Overall (builders)** | **77.1** | **71.6** | **-5.5; check 6 -5.6, check 4 +0.1** |

**The overall fell by 5.5 points. All of the fall is check 6, and check 6 fell because of how its load figure is checked against the wire time, not because a desktop budget was missed (N2).** Check 4 rose by 0.7, the first visible gain since round 09. It is still far below the bar.

### N2. Check 6: the two load budgets fail on the physical-consistency guard (REGRESSION, 66.7 -> 33.3)

- Desktop budgets met in both runs, every WebGPU tier at 59.9 / 59.5 fps. Scored run: peak competing 2.33 cores, mean 1.40 (mediaanalysisd up to 1.04 cores), idle by the scorer's rule.
- **Both load budgets fail on this guard: "first view faster than its bytes can cross the link".** At 50 Mbit/s the script counted 13,583,279 bytes, about 2.17 s of wire time, against `worldBuiltMs` 705 ms, so it calls the load not physical. Reading `scorer/ui/check_perf.ts` lines 104 to 107, the byte count is taken **after `ready`** (2,976 ms), not at world-built. Since D102 the loading screen stays up until the first view's render states are built, so `ready` comes about 2.3 s after world-built and the count includes everything that streamed in that gap. The first interactive view the scorer itself defines, max(ready, first frame, world built) = 2.98 s, is longer than the 2.17 s wire time. By that reading the load is physical and inside the 8 s budget.
- **Same result in my standalone run** (ready 3,125 ms, built 719 ms, the same 13.58 MB, `trustworthy: false` for this reason alone, peak competing 2.28 cores). It repeats, so it is not noise.
- What is real and worse than round 11: first view **0.65 s -> 2.98 s**; bytes before the view **2.66 MB -> 13.58 MB** (the two shop lightmaps of 8.9 and 2.9 MB and the five body GLBs are now fetched before the view). Bundle 45.6 MB -> 54.0 MB.
- This is a scorer reading question and the scorer is not mine to change. I report it as found. Either the guard should compare the wire time with the time it uses for the view, or the frontend should show the view before the heavy textures arrive. The chief architect and Dennis decide which. I did not re-score anything by hand.
- WebGL2 fallback (not a budget), still unstable: standalone 6.7 fps 1 % low (script's own measure), max frame 450 ms, only 964 of about 1,200 frames; scored run 51.1 fps (scorer's measure), 2 hitches of 33 ms. Round 11 was 59.5 standalone and 28.8 scored.
- Phone proxy (desktop, informative): median 59.9 fps, 1 % low 29.9, max 66.7 ms (round 11 standalone: 59.9 / 10.0, max 433 ms). Better.
- High tier: 517 draw calls, 1.57 M triangles (renderer.info), 1.11 M camera pass (round 11: 511, 1.66 M, 1.15 M). The 13th near-crowd texture (D119 ruling 5) shows no cost on WebGPU high, medium or low.
- Phone: not measured. The only record is from `df1c81c`, now 680 build inputs ago.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R12 | R11 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | modelled faces (gain); wide sideways stare on the leading man (new tell); bottom still 3.9 x the plate |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 1.92 | +0.08 | frame 2.33 -> 0.97 of the plate |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.83 | +0.08 | frame 2.42 -> 1.15; identical crossed braces, men facing away |
| R004 | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 | 2.08 | 0 | the plate's pale stacks now print dark |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 | 1.75 | **+0.33** | white heap gone; dark coats, faces readable; arms still through neighbours |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 1.92 | +0.08 | frame 1.98 -> 1.10, faces not burnt |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.58 | +0.17 | frame 5.84 -> 2.18; near man a shirt with braces, not a mannequin |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.75 | +0.17 | frame 2.97 -> 1.01; forearm still hidden |
| W01 | 2.5 | 2 | 2 | 2 | 2.5 | 3 | 2.33 | 2.33 | 0 | aisle boxes, seventh round |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | clone crouch; NEW dark diamond on necks, black slivers off cap brims |
| W03 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.17 | 0 | pale X on jackets gone (gain); blotchy hanging cloth |
| W04 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | foreground board reads as modern plywood |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.33 | +0.08 | faces read as faces; talon-like hand tips, a pale streak across one face |
| W06 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | shoes read as socks with toes |
| W08 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.33 | 0 | shoes read as socks with toes |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | smeared low-resolution hanging cloth |

Photo mean **1.97** (1.85), tour **2.29** (2.28). The photo gain is real and above one critic's drift for R108 (+0.33), R111 and R112 (+0.17 each). Each of those rises is backed by a measured tone change and, at R108, by a change I can see in `renders/round-12/critic/R108_near_men_r11_r12.jpg`. The 0.08 moves are inside drift. Tour: only W05 moved.

**The three worst criteria over all 18 images:**
1. **People** (photo mean 1.63, tour 1.70). In the render: every man in a row takes the same stance (W02 crouch, R003 crossed braces, R001 lean); men pass through men (R108 arms, W04 one dark mass of coats); flash-plate near men are still the brightest, flattest shape (R111, R112); faces now read, but with new tells: the wide sideways stare of the R001 leading man, pale eye rings at R108, a pale streak across one W05 face, a dark diamond on the necks at W02, and shoes that read as socks with toes (W07, W08).
2. **Materials** (photo 1.56, tour 2.0). In the render: plank floors are clean and even, with pale specks and soft dark blotches rather than oil and wear (R002, W06, W08). There is a modern-looking plywood board at W04, low-resolution hanging cloths at W03 and W10, and cloth with no folds (R001 sleeve).
3. **Lighting** (photo 1.88, tour 2.30). R001's bottom third is still 3.9 x the plate and the order of tones is inverted (D087). R111 is still 2.2 x its plate. R108 has overshot to 0.66 (darker than the plate; accepted in D095, not corrected). Flash near men are still the brightest thing in R111 and R112.

**Tone, render against plate** (median printed luma ratio, `tone_stats`, same script and crops as rounds 09 to 11):

| View | Frame R11 | Frame R12 | Top R11 | Top R12 | Bottom R11 | Bottom R12 | Near R11 | Near R12 |
|---|---|---|---|---|---|---|---|---|
| R001 | 1.78 | 1.49 | 0.85 | 0.69 | 4.84 | 3.93 | 4.94 | 4.17 |
| R002 | 2.33 | 0.97 | 1.82 | 0.87 | 2.38 | 0.90 | 2.65 | 1.00 |
| R003 | 2.42 | 1.15 | 2.11 | 1.05 | 2.61 | 1.25 | 2.93 | 1.40 |
| R004 | 1.15 | 1.06 | 1.18 | 1.00 | 1.12 | 1.09 | 1.18 | 1.13 |
| R108 | 1.51 | 0.66 | 1.41 | 0.71 | 1.57 | 0.66 | 1.47 | 0.59 |
| R110 | 1.98 | 1.10 | 1.67 | 0.96 | 2.22 | 1.28 | 1.70 | 0.94 |
| R111 | 5.84 | 2.18 | 4.17 | 1.49 | 7.49 | 2.84 | 7.66 | 2.85 |
| R112 | 2.97 | 1.01 | 3.03 | 1.06 | 3.01 | 0.91 | 4.08 | 1.49 |

**Mean |log2(render/plate)|: whole frame 1.15 -> 0.35, top third 0.91 -> 0.25.** This is the best tone agreement any round has measured (round 10: 0.43 / 0.54). Most of it agrees with the agent figures in D095 (light pass 18, flash lamp height and dose), which came after round 11. The change list I was given (light pass 22, crowd r19 and r21, the slice 2 room) leaves out light passes 17 to 21, crowd r17 and r18, the frontend first-draw pass and two historian passes. All of these landed between round 11 and round 12, so the gains cannot be credited to light pass 22 alone.

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %.** Mean confidence 0.94 (round 11: 0.94). The least certain pair was again R002 (P05, 0.85, the smallest image; my pick leaned on round 11's words). The flash plates were decided by the white near man (P01 R111, P02 R112) and by smooth, same-lean men on a tidy bench (P03 R110). R108 (P04) was decided at 0.95 by identical caps, smooth faces and the regular row of domed lamps, no longer by a white heap. R001 (P06) was decided at 0.99 for the fifth round running: modelled faces now, but one face and one lean down the row.

### N5. Everything that is worse than round 11

- **Check 6: 66.7 -> 33.3; overall 77.1 -> 71.6** (N2). Both load budgets fail the physical-consistency guard; first view 0.65 s -> 2.98 s; 13.6 MB before the view (2.7 MB).
- **WebGL2 fallback standalone 1 % low 6.7 fps, max frame 450 ms** (round 11 standalone 59.5).
- **Check 5 frames over 100 ms: 6 of 3358 in the scored run** (4 of 3137); max in the last 600 frames 133.3 ms (150.0). All of them in loads (standalone: 0 excluding loads).
- **New face and head tells:** the R001 leading man's wide sideways stare; pale eye rings at R108 (D119 2c, known); a dark diamond on the neck behind the ear at W02 (not in the D119 defect list); thin black slivers off cap brims (W02); a pale streak across one W05 face (perhaps the b5 jaw wedge of D119 2b; not traced).
- **R004:** the plate's pale stacks right of centre now print dark.
- **R108 darker than its plate (0.66).** Declared in D095 and not corrected (D082).
- **Check 7 estimate share of all tables 49.2 % -> 68.3 %** (chassis estimates; 564 entries, 336 estimates). Not scored, and lower is better.
- **Unchanged:** check 1 at neutral pace (60.4 / 0.0); check 3's State B arm (eighth round); W01 aisle boxes (seventh round); the clone stance.

**Gains:**
- R108's white heap is gone.
- Tone against the plates is at its best ever (1.15 -> 0.35 log2).
- Faces at matched cameras and at 0.6 m are clearly modelled faces. The round-11 lid outlines and lip notch are gone (`renders/round-12/critic/close/r001fwd_r11_r12.jpg`, `close/w05fwd_r11_r12.jpg`).
- The pale X on the jackets (W03, W05, W08) is gone.
- The phone proxy's 1 % low went 10 -> 29.9.

### N6. Slice 2 (John R room): notes only, not in the check 4 figure

The scorer's procedure does not include slice 2: `render.ts` loads `slice=magneto`, and every slice 2 camera is unsolved (D114). I rendered three unscored views by `--pose` at the historian's estimates converted with `plantToWorld`. These are `renders/round-12/slice2/R017est/` (colour and photo1914) and `R007est/` (colour).
- **R017 (estimate, run-off end):** the lens sits about half a metre from a column. The view is an empty, dark hall of mushroom-capital columns with a bare slat deck and no chassis. That fits D109 ruling 1: units leave the sim at 300 ft, so the run-off end never holds a chassis. Against plate 755 ("Chassis Leaving Rails ... to Run on Its Own Wheels") it shows none of what the plate is about. In photo mode it reads as an empty underground car park.
- **R007 (estimate):** chassis frames at stages along the lines, lit by the east sash (white blown glazing at the right), timber posts, a mottled grey floor. **No man anywhere in the room**, which is known and declared. The room reads as a clean machine with no one working it. Neither image would pass a blind test. Without workers in the room and solved cameras, a slice 2 visual score would not mean anything yet.

### N7. Guardrails and scorer coverage

1. **Leakage: clean as far as I can check.** The scorer scanned 481 files with 0 hits. The scan holds only magneto targets, and I cannot see the chassis holdout targets, so for slice 2 I grepped `sim/params/chassis_*.json`, `sim/scenarios/slice2/`, `sim/node/gen_chassis.ts`, `predict_chassis.ts`, `sim/src/model/sim.ts` and `slice2.ts` for the well-known public chassis figures (728, 748, 93, 350, 158, 1212, 12 h 28 min, 1 h 33 min, 750, 2 h 38 min). Every match is a page or leaf number, a weight range (350 to 450 lb) or an incidental decimal digit; none is a KPI value. `chassis_B.json` deliberately leaves out S001 p.142's per-operation time as a takt-time leakage risk; good practice. Notes in params point to `kpi_evidence_chassis.md` by name only. **This is not a full leakage check of slice 2: only the judge can do that.**
2. **Tuned inputs:** none found. R108 left darker than its plate (D095 ruling 1) is evidence against plate fitting. I did not audit the photo chain or light pass parameters line by line this round. The flash subject white was moved to 2.000, the top of its sourced range 1.7 to 2.0 (D095). That is within the source and not a finding.
3. **Unsourced, outside check 7's reach (unchanged):** `maxRatio = 10` (D115, declared estimate, rule of thumb not in `docs/sources.md`); check 7 still does not count `world/lighting/` or `world/materials/`.
4. **Scorer reading (N2):** the load-consistency guard compares wire time with `worldBuiltMs` but counts bytes until after `ready`. Since D102 that makes a correct load look unphysical. To be ruled by the chief architect with Dennis; not changed by me.

### N8. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; every subtest >= 90; State B causal arm below noise |
| 4 | **FAIL** | photo 1.97, tour 2.29 (both < 3.5), fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent |
| 6 | **FAIL** | desktop met; both load budgets refused by the consistency guard; phone not measured |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate.**

### N9. Highest-value fixes per role (ranked)

**Chief architect**
1. Rule on the check 6 load guard (N2) with Dennis: is it a scorer reading to fix (count bytes at the time used for the view) or a frontend fault (13.6 MB before the view)? Until then check 6 cannot exceed 33.3 even with a phone run.
2. Re-pick R108's fixed points, or rule how R108 is scored. Its first two men are still crowded within about 2 m of the lens (D068).
3. Owner phone run on this build (680 inputs since the only record).

**Frontend / performance**
1. Get the first view back toward round 11: show it before the 8.9 MB and 2.9 MB shop lightmaps and the five body GLBs, or stream them after it. That answers N2 whichever way the guard is ruled.
2. WebGL2 fallback hitches: 6.7 fps 1 % low and a 450 ms frame in the standalone run.
3. Check 5 load frames up to 133 to 150 ms.

**Crowd builder**
1. Variation in stance and lean down a row (W02 crouch, R001 lean, R003 braces): now the first tell at R001, R003, R110 and W02.
2. Man-against-man overlap at R108 and W04 (arms through neighbours, one mass of coats).
3. Head defects found here that are not in D119's list: the dark diamond on the neck (W02), black slivers off cap brims (W02), the pale streak across one face (W05). Then D119 2(c), the wide eyes: the R001 leading man's stare decided nothing on its own but is the first thing seen at 1600 px.
4. Shoes that read as socks with toes (W07, W08); hand tips that read as talons (W05; tool tip or nail not traced).
5. Flash near men in shirt sleeves still the brightest shape (R111, R112), with R112's forearm still hidden.

**Materials**
1. Floor wear and oil as texture, not specks and blotches (R002, W06, W08). D085 item 4 stands.
2. W04's foreground board (modern plywood grain); W03 and W10 hanging cloths (low resolution, smeared).

**Lighting / photo chain**
1. R001's lower half (3.9 x the plate, D087) is now the largest tone error on a famous plate. R111 (2.2) is next. No fitting (D082).
2. Keep R108 at 0.66 uncorrected (D095); no new chain change for looks.

**Machinery / environment**
1. W01 aisle boxes (seventh round).
2. R004: check whether the stacks right of centre changed material (pale on the plate and in round 11, dark now).
3. Slice 2: the R017 camera estimate puts a column against the lens; re-check when the camera is solved.

**Simulation engineer (after the judgement only, D108)**
1. Drive-off and run-off positions (D109 ruling 1): the run-off end of the John R room never holds a chassis.

### N10. What I did not finish or could not verify

- **Tour against round 11 image by image:** not possible (round-11 tour PNGs not on disk). Tour scores are held unless I saw a named change. This round's half-size JPEGs are committed for round 13.
- **Close faces:** only two poses (R001 +1.2 m, W05 +0.5 m), at the same poses as round 11.
- **Penetration per frame, face registration:** not measured by me. Agent figures in D119 only.
- **The neck diamond, cap slivers and face streak:** seen, not traced to a body or a texture.
- **Check 6 reading:** my reading of `check_perf.ts` lines 104 to 107 is from the code. I did not instrument the page to time the byte count.
- **Slice 2:** three unscored views at estimated, unsolved poses. No rubric, no blind test.
- **Leakage for slice 2:** only the public headline figures I know. The holdout values are unknown to me by design.
- **Photo chain and light passes 17 to 22:** I compared measured tone and read the decisions. I did not audit each parameter's source.
- One critic, one scale; changes of 0.08 are inside drift.
- Blindness: before the picks I had read round 11's notes, picks and visual file and D063, D093, D102 and D108 to D119, which describe the renders in words. Knowledge of the R001 NARA print from training cannot be excluded.
- No Blender run, no `check:photo`, no phone run.
