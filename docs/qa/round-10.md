# QA round 10: scorer output

- Commit: `31a44c7be40581a47bcca8e4917fce93031be440` (working tree had uncommitted changes)
- Date: 2026-12-12T13:07:46.605Z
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
| 4 | Lifelike visuals | 13.8 | FAIL | photo rubric 1.90 (8 photos), tour rubric 2.28 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 0.0 | FAIL | untrustworthy: the machine was busy during both runs (peak competing load 6.52 cores, mean 5.02 (threshold 4 cores in any 5 s interval, 37 samples)); waited 10 s for an idle machine (competing load 2.88 cores) and re-measured once; scored 0 this round, the numbers are reported (budgets met if trusted: 3 of 6) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **66.0** | |  |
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

photo rubric 1.90 (8 photos), tour rubric 2.28 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.90 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.28 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 10; before picking had opened only renders/round-10/blind/P01..P08.png (no round-10 or earlier render, no reference photo file, no progress snapshot, not pairs.json, not the key); no tone statistics run before the picks; had read round-09.md (with its picks and per-view notes) and D050-D062 describing the renders in words and figures; picks recorded in docs/qa/round-10.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-10/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-10/R002_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R003 | renders/round-10/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R004 | renders/round-10/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-10/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 2.5 | 1.92 |
| R110 | renders/round-10/R110_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R111 | renders/round-10/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R112 | renders/round-10/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-10/tour/W01_A_t1800_colour.png | 3840 | 2.33 |
| W02 | renders/round-10/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-10/tour/W03_A_t1800_colour.png | 3840 | 2.25 |
| W04 | renders/round-10/tour/W04_A_t1800_colour.png | 3840 | 2.17 |
| W05 | renders/round-10/tour/W05_A_t1800_colour.png | 3840 | 2.33 |
| W06 | renders/round-10/tour/W06_B_t1800_colour.png | 3840 | 2.33 |
| W07 | renders/round-10/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-10/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-10/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-10/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 31a44c7be4: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 10; before picking had opened only renders/round-10/blind/P01..P08.png (no round-10 or earlier render, no reference photo file, no progress snapshot, not pairs.json, not the key); no tone statistics run before the picks; had read round-09.md (with its picks and per-view notes) and D050-D062 describing the renders in words and figures; picks recorded in docs/qa/round-10.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R002 | left | 0.95 | left | no |
| P02 | R001 | left | 0.99 | left | no |
| P03 | R004 | left | 0.93 | left | no |
| P04 | R108 | right | 0.96 | right | no |
| P05 | R110 | right | 0.95 | right | no |
| P06 | R111 | left | 0.9 | left | no |
| P07 | R003 | right | 0.88 | right | no |
| P08 | R112 | right | 0.95 | right | no |

Not met:

- photo rubric >= 3.5: 1.90
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.28
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `d4cd2c18-e0d7-4cf3-8f3e-c0f7b27b3d5b` in this invocation (commit 31a44c7be4, 157 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 105 ms after the first view (first view 701 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 1.025 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 56 samples over 60.7 s (wall): proxies max 0, held max 14 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels an |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.645; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 147; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"station","id":"magneto.B.s05"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 91.9 % / 61.9 %; operations completed 26 / 27; real click on a man selects a worker: w3; worker inspector |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29100000: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29271400: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29100000: report window 28800000-29100000, units 11 (headless seed 1: 11 since the origin, 1077 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58266" ms left after the play check; resolve |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 0 of 3380, max frame 83.40 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

untrustworthy: the machine was busy during both runs (peak competing load 6.52 cores, mean 5.02 (threshold 4 cores in any 5 s interval, 37 samples)); waited 10 s for an idle machine (competing load 2.88 cores) and re-measured once; scored 0 this round, the numbers are reported (budgets met if trusted: 3 of 6)

Measured in this invocation (run `44107bc9-9256-4376-80d9-0fe255c7e505`, BUSY: peak competing load 6.21 cores, mean 3.96 (threshold 4 cores in any 5 s interval, 37 samples); run `6293abc7-46a5-44f5-bd7f-7be5e08a1fbc`, BUSY: peak competing load 6.52 cores, mean 5.02 (threshold 4 cores in any 5 s interval, 37 samples)); waited 10 s for an idle machine (competing load 2.88 cores) and re-measured once. playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 43894908 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 100 %, mean 90.4 % over 37 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: Blender (up to 3.51 cores, 73 interval(s)), Google Chrome He (up to 0.62 cores, 13 interval(s)), Google Chrome (up to 0.26 cores, 9 interval(s)), ghostty (up to 0.15 cores, 35 interval(s)), Brave Browser (up to 0.14 cores, 3 interval(s)), runningboardd (up to 0.11 cores, 26 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.52 fps | 760 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.80 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | NO | 15.00 fps | mean of the slowest 1 % of 760 frames; 99th-percentile figure 15.02 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.88 s | max(ready 759, first frame 759, world built 878) ms; 2346435 bytes before the view, minimum wire time 375 ms |
| total download streamed progressively | yes | 36945330 bytes after the first view | 2346435 bytes before the first view, 39291765 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 336 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 336 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 336 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 760 | 59.52 | 15.00 | 15.02 | 66.70 | 456 | 1077511 |
| webgpu medium | 60x | 1182 | 59.88 | 29.97 | 30.03 | 33.40 | 414 | 947578 |
| webgpu low | 60x | 1158 | 59.88 | 29.94 | 29.94 | 33.40 | 182 | 523422 |
| webgl2 medium | 60x | 1102 | 59.88 | 29.94 | 29.94 | 33.40 | 412 | 950212 |
| webgpu high | 1000x | 455 | 59.88 | 29.92 | 29.94 | 33.50 | 446 | 1068423 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 760 | 365 | 33.2 / 33.4 / 66.7 | 1 / 2 / 14 | 33 / 50 / 250 | 0 | 0 | 57, 67, 72, 78, 85, 91, 97, 102, 106, 111, 115, 120, ... |
| webgpu medium | 60x | 1182 | 19 | 33.3 / 33.3 / 33.4 | 1 / 5 / 482 | 33 / 100 / 8050 | 0 | 0 | 0, 1, 8, 24, 27, 34, 38, 42, 47, 50, 57, 60, ... |
| webgpu low | 60x | 1158 | 43 | 33.2 / 33.3 / 33.4 | 1 / 5 / 67 | 33 / 100 / 1133 | 0 | 0 | 816, 822, 833, 840, 845, 854, 859, 865, 870, 877, 882, 887, ... |
| webgl2 medium | 60x | 1102 | 98 | 33.2 / 33.3 / 33.4 | 2 / 8 / 51 | 50 / 150 / 867 | 0 | 0 | 94, 137, 181, 221, 251, 262, 268, 276, 283, 291, 303, 310, ... |
| webgpu high | 1000x | 455 | 147 | 33.2 / 33.3 / 33.5 | 1 / 2 / 9 | 33 / 50 / 167 | 0 | 0 | 59, 67, 73, 79, 86, 91, 96, 102, 106, 110, 119, 126, ... |

## Check 7: sourcing

Items passing: 705 of 705 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 479 of 479 name a source id that resolves in docs/sources.md (84 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S144, S161, S162, S163, S164, S165, S168, S312, S314, S319: names two or more).
- All tables: 373 entries (sourced 141, gap 72, derived 9, estimate 148, fitted 3); estimate share 49.2 % of valued entries, derived 3.0 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 5818 numbers in world/layout/*.json: sourced 686 (11.8 %), estimate 5132 (88.2 %; 1252 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 88.2 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 343 files; 0 allowlisted hits)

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
| background_se.json | 1252 | 0 | 1252 (1252) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 7 | 0 | 7 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2338 | 66 | 2272 (0) | 0 (0) | 2.8 % | 97.2 % | 0.0 % | 97.2 % |
| magneto_A.json | 353 | 155 | 198 (0) | 0 (0) | 43.9 % | 56.1 % | 0.0 % | 56.1 % |
| magneto_B.json | 260 | 48 | 212 (0) | 0 (0) | 18.5 % | 81.5 % | 0.0 % | 81.5 % |
| magneto_B_early.json | 304 | 48 | 256 (0) | 0 (0) | 15.8 % | 84.2 % | 0.0 % | 84.2 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 422 | 369 | 53 (0) | 0 (0) | 87.4 % | 12.6 % | 0.0 % | 12.6 % |
| **all** | 5818 | 686 | 5132 (1252) | 0 (0) | 11.8 % | 88.2 % | 0.0 % | 88.2 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.90
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.28
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: untrustworthy measurement (peak competing load 6.52 cores, mean 5.02 (threshold 4 cores in any 5 s interval, 37 samples))
- Check 6: desktop.low1 (desktop 1 % low >= 45 fps) not met: 15.00 fps; mean of the slowest 1 % of 760 frames; 99th-percentile figure 15.02 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 336 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 336 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted


---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5, high effort) on 2026-12-12. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/` or any holdout file, and I did not open the July 1914 magneto photographs. All work is at `31a44c7` ("D062"). The "uncommitted changes" flag comes only from my untracked round files, renders and the `node_modules` symlink: `git status` before the scorer run showed no modified tracked file, and all 18 render sidecars record commit `31a44c7`.

Method, the same as rounds 08 and 09 so the rounds compare like for like, with one change of order asked by the chief architect (performance first, on a quiet machine):
1. `npm run check:perf -- --round 10` standalone at 12:43 UTC, before any builder was started (trusted at the first attempt), then `npm run check:ui -- --round 10 --skip-build` on the same bundle (13 of 13). Both files are kept as `docs/qa/round-10.perf.standalone.raw.json` and `docs/qa/round-10.ui.standalone.json`, because the scorer later overwrote `round-10.perf.raw.json` and `round-10.ui.json` with its own runs (N2).
2. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu) and the ten tour waypoints (colour, 3840 px) with `npm run render`, without opening any image. R006 is not scored, as in rounds 08 and 09.
3. Made the pairs with `npm run blind:pairs -- --round 10 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-10/blind/P01..P08.png`, wrote `docs/qa/round-10.picks.md`. No tone statistics before the picks.
4. Scored the eight renders on sheets of plate crop | round-09 render | round-10 render (scratchpad, not in the repo; the plates are reference only), then the ten tour renders against their round-09 renders, with full-resolution crops of faults (`renders/round-10/critic/`).
5. Ran `scorer/ui/tone_stats.ts` on the round-10 renders (`renders/round-10/critic/tone_stats_round10.json`) and the round-09 far-field contrast measure, same rectangles, on the tour (`renders/round-10/critic/far_field_contrast_r09_r10.txt`; it reproduces round 09's own figures to three decimals).
6. Wrote `round-10.visual.json`, ran `npm run score -- --round` **once** (exit 0, 694.9 s, written 13:07 UTC), read the key only through the scorer's table.

### N1. Round 09 against round 10, as measured

| Check | R09 | R10 (scored) | R09 -> R10 |
|---|---|---|---|
| 1 Historical fit, fitted pace (average / lowest KPI) | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no file under `sim/` or `scorer/` changed since `04496e3`) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 99.7 (B arm 7.10 < 8.32) | **99.7** (B arm 7.10 < 8.32) | 0; same failure, sixth round |
| 4 Visuals | 13.8 (photo 1.90, tour 2.27, fool 0 %) | **13.8** (photo 1.90, tour 2.28, fool 0 %) | 0 |
| 5 Interaction | 100, not excellent | **100, not excellent** | 0; max frame 66.6 -> 83.4 ms (last 600 frames); excellent still withheld only by "supply effect only" on C4d and C4e |
| 6 Performance | 66.7 (4 of 6), trusted | **0.0, untrustworthy** | **-66.7: REGRESSION IN THE SCORE, caused by the measuring conditions, not shown to be in the build (N2)** |
| 7 Sourcing | 100 | **100** | 0; 84 source ids (76); 705 items (704); leakage 0 in 343 files |
| **Overall (builders)** | **77.1** | **66.0** | **-11.1** |

**Check 1, both figures as asked: 82.4 at the fitted pace (0.75, on its bound; PASS; lowest KPI 62.1) and 60.4 at neutral pace 1.0 (lowest KPI 0.0; would FAIL).** At neutral pace magneto_A scores 100 on all three KPIs and magneto_B misses by 37.8 %, 60.8 % and 60.7 %. Nothing in this block touched the simulation; this is round 08's finding unchanged (D039: the fitted pace absorbs State B work content that has no source). The scorer header still warns that CAL-08 is NOT CONVERGED (all three values on bounds).

### N2. Check 6: scored 0 because the scored run was taken on a busy machine; the quiet-machine run met the same four budgets as round 09

- **The scored figure is 0.0 and it stands as the round's figure.** The scorer measures check 6 itself, inside `npm run score -- --round`, and accepts only a run carrying the run id it generated. Its two runs (13:14 to 13:20 UTC) were BUSY: peak competing load 6.21 and 6.52 cores, mean 3.96 and 5.02 (threshold 4). The largest competitor was **Blender, up to 3.51 cores over 73 intervals**, i.e. a builder bake started after my standalone measurement was on disk, as planned. The scorer waited 10 s, saw 2.88 cores, re-measured once, and the second run was busy too. On those runs the high tier's 1 % low was 15.0 fps (365 hitches of 33 to 67 ms), so even the "if trusted" count drops to 3 of 6. I do not attribute that to the build: the medium, low and WebGL2 runs of the same invocation show the same 33 ms hitch pattern, and the quiet run below does not.
- **Quiet-machine run (standalone, not scored, trusted at the first attempt; `docs/qa/round-10.perf.standalone.raw.json`):** peak competing load 1.77 cores, mean 0.85 over 32 samples. Every tier 59.9 fps median and 59.5 fps 1 % low (WebGPU high, medium, low; WebGL2 medium; WebGPU high at 1000x), max frame 16.8 ms on every run. High tier 456 draw calls and 1.51 M triangles (renderer.info), camera pass 1.09 M (round 09: 432 and 1.49 M / 1.08 M). First view at 50 Mbit/s 0.395 s with 2.35 MB before it (round 09: 0.38 s with 2.84 MB), total 39.3 MB streamed progressively. The phone proxy (informative only) 59.9 median, 20 fps 1 % low, max 116.7 ms (round 09: 133.3). Its sidecar has `commit: null` because the standalone script is not given one; the bundle is the build of `31a44c7` (clean tree; the same 43,894,908-byte bundle the scorer measured).
- **Had that run been the scored one**, check 6 would be 66.7 (4 of 6: desktop median, desktop 1 % low, first view, progressive) and the overall 77.1, the same as round 09. That is my arithmetic, not a scorer figure.
- **Phone: not measured**, as in round 09. The only record is from build `df1c81c`; 336 build inputs have changed since (267 in round 09). Without an owner phone run check 6 cannot pass on any machine.
- **To get a scored, trusted check 6 for this commit:** run `npm run score -- --round` again while nothing else runs (no Blender, no other browser runs). I did not re-run it: the builders had started and I was told not to rely on a quiet machine. I propose nothing that weakens the trust rule; a scorer proposal for Dennis would be to let a round accept a standalone trusted run of the same bundle hash, but that is his and the scorer owner's call.

### N3. Check 4, rubric line by line

Per-criterion means over all 18 images, round 09 -> round 10: geometry 2.11 -> 2.14; materials 1.83 -> 1.81; lighting 2.14 -> 2.08; **people 1.56 -> 1.58**; props 2.03 -> 2.06; period 2.97 -> 2.97.

| View | Geo | Mat | Light | People | Props | Period | Mean R10 | R09 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.08 | **-0.08** | lighting 2 -> 1.5: frame 0.53 -> 0.41 of the plate, top third 0.37 -> 0.24 |
| R002 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | frame still 1.63; bright clean floor |
| R003 | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 | 1.83 | 0 | near shirt now dark, still reads as a bare torso |
| R004 | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 | 2.08 | 0 | a pulley and shafting at the top; still a clean roof |
| R108 | 2 | 1.5 | 2 | 1.5 | 2 | 2.5 | 1.92 | 1.92 | 0 | boxes in the aisle, fifth round |
| R110 | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 | 1.83 | 0 | bench load still a grid of primitives |
| R111 | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 | 1.83 | 0 | unchanged |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.83 | +0.08 | geometry and props up (roof shafting; hair on the bald head), lighting down (top third 1.00 -> 1.82) |
| W01 | 2.5 | 2 | 2 | 2 | 2.5 | 3 | 2.33 | 2.33 | 0 | far contrast 0.63 -> 0.59 |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.08 | +0.08 | people 1 -> 1.5: hands back at the work |
| W03 | 2 | 2 | 2 | 2 | 2.5 | 3 | 2.25 | 2.25 | 0 | braces on the work both sides; paint blotches on the column |
| W04 | 2.5 | 1.5 | 2.5 | 1.5 | 2 | 3 | 2.17 | 2.25 | **-0.08** | materials 2 -> 1.5: camouflage paint blotches on the posts |
| W05 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.33 | 0 | braces into the work; faces unchanged |
| W06 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.42 | **-0.08** | people 2 -> 1.5: a man stands inside the camera |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | unchanged |
| W08 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.33 | 0 | unchanged |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.33 | +0.08 | people 1.5 -> 2: no man inside the sheet any more |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | far contrast 0.56 -> 0.51 |

Photo mean 1.90 (1.90), tour 2.28 (2.27). Round 07 put one critic's drift at 0.1 to 0.2 per view; every change this round is 0.08, inside that drift. **I cannot claim that any view moved.** What I can say is that the gains and losses are visible in the images and listed with their cause.

**Absolute tone, render against plate** (median printed luma, `tone_stats`; same measure as round 09):

| View | Frame R09 | Frame R10 | Top third R09 | Top third R10 | Top / near field R10 (plate) | Bottom third R10 (R09) |
|---|---|---|---|---|---|---|
| R001 | 0.53 | **0.41** | 0.37 | **0.24** | 1.50 (5.23) | 0.63 (0.63) |
| R002 | 1.63 | 1.63 | 1.17 | 1.27 | 1.53 (1.04) | 1.42 (1.41) |
| R003 | 0.79 | 0.82 | 0.67 | 0.76 | 0.98 (1.22) | 0.79 (0.79) |
| R004 | 0.91 | 0.92 | 0.94 | 0.98 | 1.04 (1.00) | 0.80 (0.83) |
| R108 | 0.79 | 0.81 | 0.70 | 0.72 | 0.82 (1.01) | 0.96 (0.96) |
| R110 | 1.07 | 1.13 | 0.94 | 1.04 | 0.67 (0.61) | 1.12 (1.09) |
| R111 | 0.78 | 0.87 | 0.83 | 0.91 | 1.19 (1.15) | 0.63 (0.81) |
| R112 | 0.92 | **1.27** | 1.00 | **1.82** | 1.66 (0.84) | 0.81 (0.77) |

Mean |log2(render/plate)| over the eight plates: **whole frame 0.38 -> 0.43, top third 0.40 -> 0.54 (both worse).** Five of eight views moved towards their plates by small amounts (R003, R004, R108, R110 top, R111); the mean is worse because R001 and R112 moved away by large amounts.

**Far-field contrast in the tour** (colour, same rectangles; lower is hazier): W01 0.626 -> 0.594, W02 0.643 -> 0.551, W04 0.519 -> 0.496, W06 0.663 -> 0.647, W10 0.559 -> 0.514. A little depth grading came back with D052's extinction x 1.5; W02's rectangle also holds more shafting now, so its drop is not haze alone. Still well short of round 08 (W02 0.48, W10 0.40).

### N4. The builders' declared faults: confirmed or refuted by looking

| Declared fault | Verdict | Evidence |
|---|---|---|
| R001 too dark | **Confirmed, and worse than round 09** | frame 0.41, top 0.24 of the plate; top / near field 1.50 against 5.23. Cause on record: per-camera haze removed (D052 item 1, which round 09 N4 asked for). Honest, but the main view is further from its plate. |
| R002 too bright | **Confirmed, unchanged** | frame 1.63, bottom 1.42; the clean plank floor fills the lower half. |
| R112 too bright | **Confirmed, and worse** | frame 0.92 -> 1.27, top third 1.00 -> 1.82; the glazing band and lamps over the new shafting print too light. |
| Floor too clean beside the line | **Confirmed** | R002, R108 (right half), W01, W02 (left third), W10: wide clean, evenly lit planks. Litter now shows only as sparse pale flakes (R002 bottom right, W08 by the line), not as oil or dirt. |
| John R piers dark at distance | **Could not verify** | W01's far end is a flat dark wall with one pale panel and two small white dashes at floor level (`W01_far_end.jpg`). I cannot tell from any scored frame which surfaces are the John R piers; I make no finding either way. |
| Brace hands not as the plate shows | **Confirmed as declared (not a plate I can compare at W02/W03 directly)** | The braces are on the work and the bits touch (gain), but the hold is the r09 hold, not the S107 reading (D061 item 1). |
| Body penetration over budget | **Confirmed in the frame** | W05: the centre man's cap passes into his neighbour's head; W04: the near man's hand passes through the flywheel he holds; R001: a hanging hand against the neighbour's hip. I did not measure the per-frame figure. |
| R001 arm through the neighbour and a man looking into the lens | **Confirmed** | `R001_near_men.jpg`: the back-row man (upper centre of the frame, about x 0.53, y 0.10) stares into the lens with wide painted eyes; two middle men stand with limp hands hanging beside the work, one hand against the neighbour's hip. |
| Flat, low-detail faces | **Confirmed; the largest single giveaway** | `W05_faces.jpg`: faceted heads, black-stroke brows, pupils painted off the eye on the near-left man, who looks into the lens. |

### N5. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %.** Mean confidence 0.94 (round 09: 0.94). The least certain pairs are again the smallest and darkest (P07 R003 at 0.88, P06 R111 at 0.90). R001 (P02) was decided at 0.99 by the men, for the third round running.

**The five things that most give the renders away, ranked by how much fixing each would move a viewer** (not by ease):

1. **Faces and heads of the near men.** Painted, faceted heads with black-stroke brows, mask-like eyes, oversized plate caps; men looking into the lens. This alone decided P02 at 0.99. Where: `renders/round-10/R001_A_t1800_photo1914.png`, the upper centre (staring back-row man, about x 0.53, y 0.10) and the whole near group in the left half; `renders/round-10/tour/W05_A_t1800_colour.png`, left and centre foreground (pupils off the eye; cap through a neighbour's head).
2. **Clean, even, open floors.** Wide planks in clean perspective where every plate shows a dark, littered ground crowded with people and things. Where: `R002_B_t1800_photo1914.png`, the whole lower half (frame 1.63 x the plate); `R108_A_t1800_photo1914.png`, the right half (pale aisle with a row of dark boxes, fifth round); `tour/W02_A_t1800_colour.png` left third; `tour/W01_A_t1800_colour.png` right half.
3. **Order and spacing where the plates are packed and tangled.** Benches carry sparse grids of primitive cylinders; men stand evenly spaced with daylight between them. Where: `R110_B_t1800_photo1914.png`, the bench in the centre (grid of identical cylinders and blocks); `R003_B_t1800_photo1914.png`, the men across the frame; `R111_B` and `R112_B`, the near bench.
4. **The roof band: regular domed lamps over a bright glazing strip** (and the opposite fault at R001). Where: `R112_B_t1800_photo1914.png`, top third (1.82 x the plate); `R004_B` and `R111_B`, top third; against `R001_A`, top third at 0.24 x the plate where the plate is milky and bright.
5. **Cloth and pose.** Fold-free flat white sleeves and shirts, backs that read as bare torsos, whole rows in one identical stance, feet that read as socks. Where: `R001_A`, left third (near man's flat white sleeve and the noisy patch on his vest); `R003_B`, centre right (near man's back, `R003_near_men.jpg`); `tour/W02_A_t1800_colour.png`, the whole row (one bent-knee stance, sock feet).

### N6. Everything that is worse than round 09

- **Overall 77.1 -> 66.0 and check 6 66.7 -> 0.0** (N2): measuring conditions; must be re-run on a quiet machine before anyone quotes a check-6 change of the build.
- **R001 frame 0.53 -> 0.41 and top third 0.37 -> 0.24 of the plate**; R001 lighting 2 -> 1.5; R001 mean 2.08 -> 2.00.
- **R112 frame 0.92 -> 1.27 and top third 1.00 -> 1.82 of the plate**; R112 lighting 2 -> 1.5 (its mean still rose on content).
- **Mean tone error over the eight plates: frame 0.38 -> 0.43, top third 0.40 -> 0.54** (log2 units).
- **New: weathered paint reads as camouflage.** Sharp-edged pale grey blotches scattered evenly from floor to top on posts and columns (W04 posts and right column, W03 central column, W08 rack posts, W09, W10 near columns; `W04_posts_paint.jpg`, `W04_column_paint.jpg`). Real wear sits at hand and boot height and along edges; this looks like a stencil. W04 materials 2 -> 1.5. D060 called the paint "subtle"; at tour distance it is not.
- **New: a man stands inside the camera at W06** (lower left, a flat brown torso over about a sixth of the frame; `W06_near_left.jpg`). W06 people 2 -> 1.5. The tour pose and time are unchanged, so a crowd placement moved into the camera; the tour has no near-plane clearance test for men.
- **Check 5 max frame 66.6 -> 83.4 ms** (last 600 frames of the scored run, taken while builder agents were running; my quiet standalone check:ui gave 100.0 ms over all frames, 0 frames over 100 ms); still under 100 ms, 0 console errors.
- **Draw calls up:** high tier 432 -> 456 (camera pass 339 -> 367), low 173 -> 181 (quiet run). No budget affected.
- **Check-1 at neutral pace and check 3's State B arm unchanged** (sixth round for check 3). Phone record staler (336 inputs).

**Gains:** W02 hands back at the work (round 09's worst people regression is fixed); W09 man no longer inside the sheet; braces on the work at W03 and W05; R112 bald head fixed and roof shafting in R112, R004, W02, W06; R003 near shirt no longer prints pale; first-view bytes 2.84 -> 2.35 MB (quiet run); a little far-field haze back in the long tour views.

### N7. Guardrails and scorer coverage

1. **Leakage: clean.** The scorer scanned 343 files with 0 hits. My own grep of the 89 changed text files outside `docs/`, `renders/` and `scorer/` since round 09's commit (`04496e3`) for the nine target values found 0 hits.
2. **Round-09 rulings applied and closed:** the R001 per-camera haze is gone (`perCamera: {}`, kept as `perCamera_withdrawn`, D052 item 1); the pass-10 flash geometry is restored and frozen (D052 item 2); the iron reflectance now follows a verified source (S319, D058/D060); the 22 unmarked library values are now marked `estimate` (D060).
3. **Still fitted to the plates check 4 compares against (guardrail 1 in spirit, disclosed, not a KPI):** the shop extinction 0.003 / 0.012 per m is labelled "estimate, FITTED, PROVISIONAL" and frozen (D052 item 4), and the flash charge per photograph (R001 28, R003 16, R108 3.25, R110 3, R111 35, R112 20) is fitted per plate by scan. Both are on record and frozen; I accept the freeze, and note they remain plate-fitted inputs to the score they are judged by.
4. **Coverage gap unchanged (guardrail 2):** check 7 still counts only `sim/params` and `world/layout`, not `world/lighting/` and `world/materials/` (round 09 N10 item 2; D058 item 4 keeps it as an open proposal for Dennis).

### N8. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail; CAL-08 on all three bounds |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; every subtest >= 90 (magneto_B bottleneck 93.3); State B causal arm below noise for the sixth round |
| 4 | **FAIL** | photo rubric 1.90 < 3.5; tour rubric 2.28 < 3.5; fool rate 0 % < 10 %; 8 < 20 reference photos scored |
| 5 | **PASS** | 13 of 13; not excellent (supply effect only on C4d and C4e) |
| 6 | **FAIL** | scored run untrustworthy (0.0); on the quiet standalone run the desktop budgets are met, but the phone is not measured (stale record), so it would fail anyway: pass needs "desktop met and phone loads" |
| 7 | **PASS** | 705 of 705; leakage clean |

**Slice 1 does not pass its gate.** Failing thresholds: check 4 (photo rubric >= 3.5, tour rubric >= 3.5, fool rate >= 10 %, at least 20 reference photos) and check 6 (phone loads, phone >= 30 fps; and this round also the desktop 1 % low >= 45 fps in the scored, untrusted run).

### N9. Highest-value fixes per role (ranked)

**Crowd builder**
1. The `wait.h27` clip (D061 item 5): gaze down to the work, arms in; this removes R001's stare and limp hands, which decide the most famous view.
2. Face texture: pupils inside the eye, no black-stroke brows, softer shading (W05, R001). Even without new heads this is the largest visible fault per pixel.
3. Cap and head penetration between neighbours (W05) and hands through held parts (W04).
4. R003's near back: fabric folds or a waistcoat over the shirt, so it stops reading as a bare torso (fifth round).

**Materials**
1. Weathered paint: confine wear to hand, boot and edge height, soften and darken the edge, reduce contrast; no blotches at mid-column (W04, W03, W08, W10).
2. Dirt beside the line by oil staining and dust film near troughs and benches (D060 item 3), first at R002's floor and R108's aisle.

**Lighting**
1. A diagnosis (not a fit) of why R001 and R112 move in opposite directions with the same glazing: R112's glazing band too bright, R001's roof too dark. No new per-camera inputs.

**Environment builder**
1. The lightmap-UV fault in the wall LODs (D062 item 3) and the R108 / W01 aisle boxes (fifth round): source them or remove them.
2. A near-plane clearance test for men at every tour pose and matched camera (W06).

**Machinery and props**
1. Dense, overlapping bench loads at R110, R111, R112 (rods, pistons, tangled), replacing the grid of primitives.

**Frontend / performance**
1. Ask the owner for a phone run on this build; nothing else stands between check 6 and a pass once the desktop is measured on a quiet machine.

**Chief architect / scorer owner**
1. Re-run `npm run score -- --round` on a quiet machine for a trusted, scored check 6 at this commit (N2), or decide with Dennis how a round may use a trusted standalone run.
2. The check-7 information line for `world/lighting/` and `world/materials/` (still open).

### N10. What I did not finish or could not verify

- **Check 6 as scored is untrustworthy**, and I did not re-run the scorer. The trusted quiet-machine figures are from the standalone script, which the scorer does not count.
- **John R piers:** not identified in any scored frame (N4).
- **Penetration per frame:** not measured by me; my statements are from what is visible.
- **One critic, one scale.** Every per-view change this round (0.08) is inside the drift round 07 estimated; the means did not move.
- **Blindness.** Before the picks I had read round 09's notes and picks and D050 to D062, which describe the renders and plates in words and numbers. Knowledge of the R001 NARA print from training cannot be excluded. No image other than the eight pairs was opened before the picks.
- No Blender run; no `check:photo`.
