# QA round 09: scorer output

- Commit: `04496e3652fc21e5e05248d8e848090ba713aa8f` (working tree had uncommitted changes)
- Date: 2026-12-12T06:30:52.054Z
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
| 4 | Lifelike visuals | 13.8 | FAIL | photo rubric 1.90 (8 photos), tour rubric 2.27 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 66.7 | FAIL | 4 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **77.1** | |  |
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

photo rubric 1.90 (8 photos), tour rubric 2.27 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.90 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.27 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 09; before picking had opened only renders/round-09/blind/P01..P08.png (no round-09 or earlier render, no reference photo file, no progress snapshot, not pairs.json, not the key); no tone statistics run before the picks; had read round-08.md, D043-D048 and the light-pass-11 fit tables (numbers only) describing the renders in words and figures; picks recorded in docs/qa/round-09.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-09/R001_A_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R002 | renders/round-09/R002_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R003 | renders/round-09/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R004 | renders/round-09/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-09/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 2.5 | 1.92 |
| R110 | renders/round-09/R110_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R111 | renders/round-09/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R112 | renders/round-09/R112_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-09/tour/W01_A_t1800_colour.png | 3840 | 2.33 |
| W02 | renders/round-09/tour/W02_A_t1800_colour.png | 3840 | 2.08 |
| W03 | renders/round-09/tour/W03_A_t1800_colour.png | 3840 | 2.25 |
| W04 | renders/round-09/tour/W04_A_t1800_colour.png | 3840 | 2.25 |
| W05 | renders/round-09/tour/W05_A_t1800_colour.png | 3840 | 2.33 |
| W06 | renders/round-09/tour/W06_B_t1800_colour.png | 3840 | 2.42 |
| W07 | renders/round-09/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-09/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-09/tour/W09_B_t1800_colour.png | 3840 | 2.33 |
| W10 | renders/round-09/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 04496e3652: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 09; before picking had opened only renders/round-09/blind/P01..P08.png (no round-09 or earlier render, no reference photo file, no progress snapshot, not pairs.json, not the key); no tone statistics run before the picks; had read round-08.md, D043-D048 and the light-pass-11 fit tables (numbers only) describing the renders in words and figures; picks recorded in docs/qa/round-09.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R003 | right | 0.93 | right | no |
| P02 | R002 | left | 0.92 | left | no |
| P03 | R112 | right | 0.95 | right | no |
| P04 | R108 | left | 0.96 | left | no |
| P05 | R004 | right | 0.88 | right | no |
| P06 | R111 | right | 0.92 | right | no |
| P07 | R001 | right | 0.99 | right | no |
| P08 | R110 | left | 0.95 | left | no |

Not met:

- photo rubric >= 3.5: 1.90
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.27
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `b2c047d9-2e09-4505-b719-31d6084996ef` in this invocation (commit 04496e3652, 139 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 79 ms after the first view (first view 537 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 1.017 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.1 s (wall): proxies max 0, held max 14 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.746; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 147; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.3 % / 63.0 %; operations completed 26 / 28; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29016300: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29150600: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29016300: report window 28800000-29016300, units 8 (headless seed 1: 8 since the origin, 1074 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58320" ms left after the play check; resolved  |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 0 of 3175, max frame 66.60 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

4 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `fbd2ad7f-d58d-4297-b49f-beecf2d6e744`, idle: peak competing load 3.19 cores, mean 2.18 (threshold 4 cores in any 5 s interval, 31 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 44102919 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 98 %, mean 85 % over 31 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: mediaanalysisd (up to 0.98 cores, 31 interval(s)), Brave Browser (up to 0.09 cores, 10 interval(s)), loginwindow (up to 0.05 cores, 5 interval(s)), WhatsApp (up to 0.05 cores, 2 interval(s)), WindowServer (up to 0.04 cores, 31 interval(s)), Brave Browser He (up to 0.04 cores, 2 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1200 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 59.52 fps | mean of the slowest 1 % of 1200 frames; 99th-percentile figure 59.52 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.60 s | max(ready 382, first frame 382, world built 597) ms; 2838868 bytes before the view, minimum wire time 454 ms |
| total download streamed progressively | yes | 36868951 bytes after the first view | 2838868 bytes before the first view, 39707819 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 267 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 267 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 267 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 432 | 1077124 |
| webgpu medium | 60x | 1201 | 59.88 | 59.52 | 59.52 | 16.80 | 405 | 914795 |
| webgpu low | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 173 | 509841 |
| webgl2 medium | 60x | 1200 | 59.88 | 55.02 | 59.52 | 33.30 | 402 | 919781 |
| webgpu high | 1000x | 601 | 59.88 | 59.52 | 59.52 | 16.80 | 436 | 1078842 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu medium | 60x | 1201 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu low | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgl2 medium | 60x | 1200 | 1 | 33.3 / 33.3 / 33.3 | n/a | n/a | 0 | 0 | 906 |
| webgpu high | 1000x | 601 | 0 | n/a | n/a | n/a | 0 | 0 |  |

## Check 7: sourcing

Items passing: 704 of 704 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 479 of 479 name a source id that resolves in docs/sources.md (76 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 373 entries (sourced 141, gap 72, derived 9, estimate 148, fitted 3); estimate share 49.2 % of valued entries, derived 3.0 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 4024 numbers in world/layout/*.json: sourced 686 (17.0 %), estimate 3338 (83.0 %; 1224 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 83.0 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 334 files; 0 allowlisted hits)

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
| background_se.json | 1224 | 0 | 1224 (1224) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| clip_exclusions.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| crowd_stagger.json | 7 | 0 | 7 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 1400 | 66 | 1334 (0) | 0 (0) | 4.7 % | 95.3 % | 0.0 % | 95.3 % |
| magneto_A.json | 353 | 155 | 198 (0) | 0 (0) | 43.9 % | 56.1 % | 0.0 % | 56.1 % |
| magneto_B.json | 260 | 48 | 212 (0) | 0 (0) | 18.5 % | 81.5 % | 0.0 % | 81.5 % |
| magneto_B_early.json | 304 | 48 | 256 (0) | 0 (0) | 15.8 % | 84.2 % | 0.0 % | 84.2 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 422 | 369 | 53 (0) | 0 (0) | 87.4 % | 12.6 % | 0.0 % | 12.6 % |
| **all** | 4024 | 686 | 3338 (1224) | 0 (0) | 17.0 % | 83.0 % | 0.0 % | 83.0 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.90
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.27
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 267 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 267 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted


---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5, high effort) on 2026-12-12. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/` or any holdout file, and I did not open the July 1914 magneto photographs. I ran `npm run score -- --round` **once** at `04496e3` (exit 0, 378.5 s, written 06:30 UTC). The "uncommitted changes" flag comes only from my untracked round files and renders: `git status` before the run showed no modified tracked file, and all 18 render sidecars record commit `04496e3`.

Method, the same as round 08 so the rounds compare like for like:
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu) and the ten tour waypoints (colour, 3840 px) with `npm run render`, without opening any image. R006 is not scored, as in round 08 (transmission-magneto line, not in this slice's build).
2. Made the pairs with `npm run blind:pairs -- --round 09 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-09/blind/P01..P08.png`, wrote `docs/qa/round-09.picks.md`. No tone statistics before the picks.
3. Scored the eight renders on sheets of plate crop | round-08 render | round-09 render (scratchpad, not in the repo; the period plates are reference only), then the ten tour renders against their round-08 renders, with full-resolution crops of faults (`renders/round-09/critic/`).
4. Ran `scorer/ui/tone_stats.ts` on the round-09 renders (`renders/round-09/critic/tone_stats_round09.json`) and a far-field contrast measure on the tour (`renders/round-09/critic/far_field_contrast_r08_r09.txt`).
5. Wrote `round-09.visual.json`, ran the scorer, read the key only through the scorer's table.

### N1. Round 08 against round 09, as measured

| Check | R08 | R09 | R08 -> R09 |
|---|---|---|---|
| 1 Historical fit, fitted pace (average / lowest KPI) | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no file under `sim/` changed since `5fc1e5a`) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 99.7 (B arm 7.10 < 8.32) | 99.7 (B arm 7.10 < 8.32) | 0; same failure, fifth round |
| 4 Visuals | 13.6 (photo 1.88, tour 2.26, fool 0 %) | **13.8** (photo 1.90, tour 2.27, fool 0 %) | +0.2, inside one critic's drift |
| 5 Interaction | 100, not excellent | 100, not excellent | 0; max frame 100.00 -> 66.60 ms; excellent still withheld only by "supply effect only" on C4d and C4e |
| 6 Performance | 66.7 (4 of 6) | **66.7 (4 of 6)** | 0 in score; real gains underneath (N6) |
| 7 Sourcing | 100 | 100 | 0; 76 source ids (70); leakage 0 in 334 files |
| **Overall (builders)** | **77.1** | **77.1** | **0.0** |

**Check 1, quoted at both paces as asked: 82.4 at the fitted pace (0.75, on its bound; PASS) and 60.4 at neutral pace 1.0 (lowest KPI 0.0; would FAIL).** At neutral pace magneto_A scores 100 on all three KPIs and magneto_B misses by 37.8 %, 60.8 % and 60.7 %. Nothing in this block touched the simulation, so this is round 08's finding unchanged: the fitted pace absorbs State B work content that has no source (D039).

**Regressions, as prominently as the gains:**
- **R002 lighting and materials (mean 1.92 -> 1.75).** Frame 1.63 x the plate (round 08: 0.90), bottom third 1.41: the clean plank floor now prints light grey and fills the frame where the plate is a dark ground. The harm arrived with the shared pan and charge 0 (pass 10, D045 item 3) and pass 11 only reduced it (2.07 -> 1.64).
- **R001 frame darker:** 0.63 -> 0.53 of the plate; top/near field 2.97 -> 2.27 against the plate's 5.23. The main view moved away from its plate in tone.
- **W02 people (1.5 -> 1.0).** The near State A men now stand with forearms showing across their backs (an arm through the torso or hands behind the back), heads bowed onto the chest and no hand at the work (`renders/round-09/critic/W02_near_right.jpg`). Round 08 had their hands forward at the line.
- **New figure faults:** in R001 one man's forearm passes through his neighbour's arm and one man stares into the lens with a stretched neck (`R001_near_men.jpg`); in R112 a man has a bald, featureless pale head that reads as a mannequin (`R112_pale_head.jpg`).
- **Tour atmosphere (W01, W02, W10 lighting 2.5 -> 2.0):** the shop haze cut removes the depth grading of the long views (N3).
- **Bytes before the first view 1.99 -> 2.84 MB (+43 %).** The view is still at 0.60 s; noted for the frontend, no budget affected.
- Camera-pass triangles on high 1.04 M -> 1.08 M, draw calls 417 -> 432 (low 148 -> 173).
- Unchanged failures: check 3 State B arm (fifth round), phone record stale (now 267 inputs changed), fool rate 0 of 8, 8 of 20 reference photos, the dark boxes in the State A aisle (R108, W01; fourth round), the R003 near shirt that reads as a bare back (fourth round).

**Gains:** matched-view top thirds fixed by the haze cut (R108, R110, R111, R112; N2); R001's machined flywheel now reads as bare iron; W03 stage detail correct (every unit shows its magnets); the brace clip puts the brace on the work at W03; R003's driver is on the work, not before the face; W09's new view reads well; WebGL2 hitch gone (N6).

### N2. Check 4 per view

Per-criterion means over all 18 images, round 08 -> round 09: geometry 2.06 -> 2.11; materials 1.83 -> 1.83; lighting 2.14 -> 2.14; **people 1.56 -> 1.56**; props 2.00 -> 2.03; period 2.94 -> 2.97.

| View | R08 | R09 | Change | What moved |
|---|---|---|---|---|
| R001 | 2.00 | 2.08 | +0.08 | materials 1.5 -> 2 (bare-iron disc); people stay 1.5 with new faults |
| R002 | 1.92 | 1.75 | **-0.17** | lighting 2 -> 1.5, materials 2 -> 1.5 (frame 1.63, bright clean floor) |
| R003 | 1.83 | 1.83 | 0 | driver on the work (gain) against bare-looking back and spacing (unchanged) |
| R004 | 2.08 | 2.08 | 0 | unchanged |
| R108 | 1.83 | 1.92 | +0.08 | lighting 1.5 -> 2 (frame 1.22 -> 0.79, far end no longer white) |
| R110 | 1.83 | 1.83 | 0 | bench loads irregular now, still sparse primitives |
| R111 | 1.75 | 1.83 | +0.08 | lighting 1.5 -> 2 (top third 1.83 -> 0.83) |
| R112 | 1.75 | 1.83 | +0.08 | lighting 1.5 -> 2 (top third 3.48 -> 1.00); mannequin head |
| Tour | 2.26 | 2.27 | +0.01 | W09 +0.33 (new view), W03 +0.17; W02 -0.17, W01 -0.08, W10 -0.08 |

Round 07 put one critic's drift at 0.1 to 0.2 per view; only W09 (+0.33) and R002 / W02 (-0.17) are at or beyond it.

**Absolute tone, render against plate** (median printed luma, `tone_stats`):

| View | Frame R08 | Frame R09 | Top third R08 | Top third R09 | Top / near field R09 (plate) | Bottom third R09 |
|---|---|---|---|---|---|---|
| R001 | 0.63 | **0.53** | 0.48 | **0.37** | 2.27 (5.23) | 0.63 |
| R002 | 0.90 | **1.63** | 0.74 | 1.17 | 1.35 (1.04) | 1.41 |
| R003 | 0.76 | 0.79 | 0.57 | 0.67 | 0.86 (1.22) | 0.79 |
| R004 | 0.91 | 0.91 | 1.04 | 0.94 | 0.99 (1.00) | 0.83 |
| R108 | 1.22 | 0.79 | 1.49 | 0.70 | 0.79 (1.01) | 0.96 |
| R110 | 1.18 | 1.07 | 1.38 | 0.94 | 0.62 (0.61) | 1.09 |
| R111 | 1.04 | 0.78 | 1.83 | 0.83 | 1.00 (1.15) | 0.81 |
| R112 | 1.54 | 0.92 | 3.48 | 1.00 | 0.91 (0.84) | 0.77 |

Mean |log2(render/plate)| over the eight plates: **top third 0.76 -> 0.40** (halved); **whole frame 0.32 -> 0.38** (slightly worse, from R001 and R002). The roof excess named in round 08 N2 is gone from the matched views; the error now sits in R001 (too dark) and R002 (too bright).

### N3. Ruling 1 (D048 item 1): shop haze at one fifth. The matched views improved; the walk is now too clean, and the fit is not identified.

- **What it fixed.** The top-third error of the matched views halved (N2). That is real and visible on R108, R111, R112.
- **What it cost in the walk.** Far-field contrast in the long tour views rose by 14 to 34 % and the far end darkened by 6 to 30 % (W01 contrast 0.55 -> 0.63, W02 0.48 -> 0.64, W06 0.54 -> 0.66, W10 0.40 -> 0.56; `far_field_contrast_r08_r09.txt`). By eye W02, W10 and W01 now read as clean, still air; round 08's far ends had a graded veil. The floor layer (0.002 per m) is the lowest in the project's history (pass 1: 0.004). The builder's own physical reading is a visibility of about 2 km at the bench and 490 m under the roof.
- **Against the plates.** The plates' depth haze is mixed: R004, R108, R111, R112 are murky without a milky veil (the cut is consistent with them), but R001, the one print with long sight lines, shows a strongly lifted far end (roof 5.6 x its near field). R001's own plate wants **more** haze, not less: at the new shop value without its per-camera factor its roof would sit 2.56 stops below the plate (pass-11 `haze_fit_all8.txt`).
- **Why I do not accept the value as identified.**
  1. The fit zones are the roof and far-window zones of the plates, the very zones whose content is known to be missing (D048 item 7: line shafts, belts, hangers, the large duct). On the plates those zones are filled with dark clutter a few metres away, seen through a short haze path. In the render they are empty space seen through 13 to 56 m of haze. Cutting the extinction is the cheapest way to darken empty space, so the fit absorbs missing geometry.
  2. The held-out zones are flat (0.639 -> 0.625): nothing outside the fit confirms it.
  3. D048's own reservation (the in-scatter source is about 18 times the floor radiance) names a second cause the extinction fit also absorbs.
- **Ruling: the builders are partly wrong.** The cut is a correct diagnosis of where the matched-view excess comes from (in-scatter, not glazing) and a wrong choice of lever. It should be held as provisional: (a) fix the in-scatter source level first, (b) add the missing overhead, (c) then re-fit one haze on all eight plates **including R001 without a per-camera value**, with the far-field contrast of the tour reported as a side effect. Until then I score the tour's long views at lighting 2.0.

### N4. Ruling 2 (D048 item 2): R001 at 15 times the shop haze is a tuned input, not a property of the photograph as recorded.

A finding against guardrail 1 in its spirit, applied to check 4 as in round 08 N7 item 1 (no KPI is involved, and the value is disclosed and marked `estimate`, so guardrail 2 is met on paper).
1. **It was fitted on the plate it is judged against.** Pass 7d scanned scale 1, 2, 3, 5 on R001's zones and took the knee. It acts only in R001's matched render, never in the visitor's walk (`perCamera.R001.src`). A knob that exists only in the scored view and is set by the scored view is a fit to the score.
2. **It preserves a fit to a model pass 11 says was wrong.** The absolute value was fitted under the old in-scatter balance. Pass 11 found that balance too bright by a large factor and changed the shop value. Keeping R001's absolute extinction "unchanged" keeps a number fitted under the old, wrong model. The ratio went from 3 to 15 without one new piece of evidence about R001.
3. **The other September-1913 plate in the same shop, R108, gets 1 x.** A 15 x difference in air density between two plates of the same shop and month needs evidence about the day (season, weather, stoking, time of day). None is recorded. The project's own note (`singleScatterAlbedo_why`, point 3) says the R001 difference "is the photograph (exposure, flash share, print), not the date". A property of the print belongs in the print model (the photo1914 pass for a silver print against a halftone), not in the scene's air.
4. **It does not even reach the plate:** R001's top third is still 0.37 of the plate.
- **Ruling:** remove the per-camera density, or re-derive it with evidence independent of R001's zones. If R001's milky top is a print property, model it as one, per print type and with a stated mechanism, and report the residual. The score effect is small (R001 lighting is 2 either way); the precedent is not.

### N5. Ruling 3 (D048 items 3 and 4): one flash geometry on eight plates. The rule is right; this refit is not progress.

- One geometry for all plates with a charge per exposure (D043) is the right rule, and I support keeping it.
- **But the re-fitted geometry is not supported by the data.** Most of the joint gain (1.047 -> 0.597) comes from the haze change. At the new haze, the old pass-10 geometry gives 0.634 and the new one 0.597: a gain of 0.037, inside the band where "height and cutoff are not separately identified (five pairs within 0.04)". The held-out rms got slightly worse (0.903 -> 0.913).
- **The best-constrained plate prefers the old geometry.** R001 (a face at a known distance, the plate D045 made the bound for every charge) fits 0.61 at the old geometry against 0.66 at the new one, and its holdout is 1.42 against 1.63. R003 is 0.29 against 0.36.
- **The trade:** R001, R003 and R108 worse, R110 and R111 better, all within a flat optimum. Visually I could not attribute any rubric change to the geometry itself. My scores move with the haze and contents, not with the flash.
- **Ruling:** keep one geometry, but keep the pass-10 geometry unless a new fit beats it outside the non-identification band and on the holdouts. Then freeze the flash. More flash fitting will not close any gap the rubric sees.

### N6. Check 6: trusted run, real gains, and the phone not measured

- **Run used: the scored run, first attempt.** Trusted by the rule: peak competing load 3.19 cores, mean 2.18 over 31 samples (threshold 4). No repeat was needed and none was made. No other agent was running. Spotlight (`corespotlightd`) and `mediaanalysisd` were busy before the run, indexing the new renders; `mediaanalysisd` used up to 0.98 cores during it. Whole-GPU utilisation was 85 % mean, 98 % peak, own rendering included.
- **WebGL2 medium 1 % low 14.40 -> 55.02 fps** (1 hitch of 33 ms; round 08: 34 hitches, worst 166.7 ms). D047's material-sharing fix delivers what D047 said it could not yet show. **WebGPU high 1 % low 51.15 -> 59.52 fps**, 0 hitches (round 08: 2 hitches in the scored run, 30 in my repeat). This is the D048 trusted figure reproduced by an independent run.
- Score unchanged at 66.7 because the two phone budgets are **not measured**: the only phone record is from build `df1c81c`, with 267 build inputs changed since. A new owner phone run is needed; nothing on this desktop can stand in for it.
- First view 0.60 s; bytes before it rose 1.99 -> 2.84 MB (N1).

### N7. Ruling 4 (D047): W03 stage detail, the new W09 view and the men inside the sheet

- **W03 stage detail: fixed.** Every unit in front of the brace men now carries its magnets; the bare discs of round 08 are gone (`W03_left_braces.jpg`). The brace clip works there: braces stand on the wheel with the bit in the work. W03 people 1.5 -> 2.0. Still: five identical leaning brace men, one forearm entering a neighbour, and boots that read as bare feet under the line.
- **W09 new view: better.** The line, its men and the loaded flywheels read well (geometry 1.5 -> 2.5, props 2.0 -> 2.5; `W09_right_men.jpg`). The chief architect's approval of the view is reasonable.
- **The men inside the hanging sheet: confirmed and prominent.** At W09's left edge at least six north-bench men stand with heads and bodies inside the sheet; only forearms and hands show on the bench, and the sheet passes through the bench itself (`W09_left_sheet.jpg`). Round 08 N4 reported the same men from the old pose. Moving the camera did not fix the defect; it moved it into the corner of an approved view. It is a layout conflict between the hanging and the north-bench work positions (environment), not a camera problem. W09 people stay 1.5.

### N8. Ruling 5: the men. The script-built characters cannot reach the bar. This approach is a dead end for check 4.

**Evidence over three rounds:** people 1.39 (round 07) -> 1.56 (round 08) -> **1.56 (round 09)** over 18 images. Every gain since round 07 came from data fixes: outfits per state, exclusions, the carry, now the brace clip. Each crowd pass also brings new faults:
- this round W02's arms across the backs, R001's arm through a neighbour and a man staring into the lens, R112's bald mannequin head;
- round 08 the tools held in the air.

The structural faults named in round 07 are unchanged:
- **Faces.** Painted, faceted heads with black-stroke brows and mask-like eyes at 1 to 3 m (`W05_back_row.jpg`, `R001_near_men.jpg`).
- **Cloth.** Torsos are sacks without folds; light shirts clip to flat white and still read as bare backs (R003, fourth round).
- **Caps.** Oversized, plate-like caps.
- **Penetration.** 72.6 per frame against a limit of 32 (D044 item 7), and visible in the frame.
- **Poses.** Clones in identical lean (W02, W03).
- **Feet.** They read as socks or bare toes.

**Blind test.** In the blind test the men decided the pair at 0.99 (P07, R001), as at 0.99 in round 08.

**Ruling.** The bar is a viewer who hesitates at R001. Characters built by script on the MakeHuman base, with procedural garments and painted faces, have shown no movement in people for a round and a ceiling I estimate at about 2 to 2.5, not 3.5. D041 item 5 reached the same conclusion; this round adds a flat round of evidence. Further crowd passes on these bodies are polishing around a dead end.

**What it takes.** Character assets with:
- sculpted or scanned heads with real skin texture;
- garments with real folds (cloth-simulated and baked per pose);
- captured or carefully keyed motion, with hand contact on the work.

That is the owner's decision on ready-made CC0 characters (D041 item 5), still open. Until then, only fixes that remove visible faults (penetration, arms through backs, the bald head, the bare-looking back) are worth doing.

### N9. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %.** Mean confidence 0.94 (round 08: 0.935).

What gave the renders away, in order:
1. clean, even plank floors and aisles (all eight; worse in R002, now light grey);
2. a regular row of domed lamps over a bright glazing band (P03, P05, P06);
3. men spaced apart and ordered where the plates pack them (P01, P06, P08);
4. doll faces, plate caps and fold-free white shirts (P07);
5. a grid of identical blocks on a bare bench (P08: still a grid in the blind crop despite machinery pass 7).

The least certain pair is again the smallest and darkest (P05, R004, 0.88). Tone does not decide any pair now; contents and order do.

### N10. Other findings (guardrails, scorer coverage)

1. **(Guardrail 1, check 4) R001 per-camera haze:** N4.
2. **(Guardrail 2, coverage gap in the scorer)** Check 7 scans `sim/params` and `world/layout/*.json` only, so the lighting and material values that feed check 4 are outside every sourcing count: `world/lighting/shop_se.json` (haze, flash charges, the per-camera density) and `world/materials/library.json`. I checked this in `scorer/checks/check7_sourcing.ts`. Many of those values are fitted to the plates check 4 compares against, and none is counted as `fitted`. Proposal for the scorer owner: a check-7 line, reported but not scored, that counts attributed, estimate and fitted values in `world/lighting/` and `world/materials/`, with per-camera values listed separately.
3. **(Guardrail 2) Machined-iron F0 0.56** (D048 item 5): the reasoning is physical (tabulated F0 of iron) and marked estimate, but it has no `docs/sources.md` entry yet, as D048 says. The task was set by an R001 residual, yet the value chosen is the physical one, not a fitted one. I accept it on substance; the ledger entry is still owed.
4. **Leakage:** clean. The scorer scanned 334 files with 0 hits. My own grep of the 42 text files outside `docs/`, `scorer/` and `renders/` changed since `5fc1e5a` found 0 hits for the 12 target values and the chassis headline phrases.
5. **Display fill** (round 08 N4): removed (D044 item 6); troughs now show the sim's stock. Closed.
6. **Skin-tone distribution** (round 08 N7 item 6): now cited to S163 with complexion values as estimates (D046 item 4). Closed for my purposes.

### N11. Largest gaps, ranked by rubric cost, and what would close each

Cost = shortfall from 3.5 per image, averaged over the 18 scored images.

1. **The men: people 1.56, shortfall 1.94; plus about 0.5 of materials through fold-free cloth.**
   - Closed only by a change of character assets (N8; D041 item 5, owner's decision).
   - Meanwhile: fix penetration and arm faults (W02, R001), the bald head (R112), the bare-looking back (R003), and desynchronise poses.
2. **Surfaces too clean and uniform: materials 1.83, shortfall 1.67.**
   - Oil, litter, swarf and wear on the planks and aisles; R002 now shows a large light clean floor.
   - Weathered structure paint, and grey, mixed-size trough heaps (R108's are still pale).
3. **Density, overhead and composition: props 2.03, shortfall 1.47; geometry 2.11, shortfall 1.39.**
   - The plates are packed; the renders are spaced, ordered and open.
   - The overhead is missing its shafts, belts, hangers and duct (D048 item 7), the same content the haze fit is now standing in for (N3).
   - Three compositions still do not correspond: R002 (subject), R108 (men too small and too far right, boxes in the aisle), R004 (racks at the side).
   - Bench loads are sparse primitives where the plates show a tangle.
4. **Lighting: 2.14, shortfall 1.36.**
   - R001 too dark (frame 0.53) and R002 too bright (1.63).
   - Long tour views are now too clean (N3).
   - Not closable by more fitting of flash or haze; it follows from item 3.

Period (2.97) is not limiting.

### N12. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail; CAL-08 on all three bounds |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B arm below noise for the fifth round |
| 4 | **FAIL** | 13.8; photo 1.90, tour 2.27, fool 0 %, 8 of 20 photos |
| 5 | **PASS** | 13 of 13; not excellent (supply effect only) |
| 6 | **FAIL** | desktop met in a trusted run with a real margin now; phone not measured (stale record) |
| 7 | **PASS** | 704 of 704; leakage clean; coverage gap for lighting values (N10 item 2) |

**Slice 1 does not pass its gate** (checks 4 and 6). Check 6 now fails only on the missing phone measurement, which is the owner's to supply. Check 4 is far from its line (photo 1.90 against 3.5), and its largest part waits on the character decision.

### N13. Highest-value fixes per role (ranked)

**Crowd builder**
1. Fix the W02 near men (forearms across the backs, no hand at the work) and the R001 arm through a neighbour. Check every brace-variant body from behind, not only from the front.
2. The R112 bald, featureless head: a missing hair or cap mesh, or a variant with no headwear and no hair.
3. The R003 near shirt that reads as a bare back (fourth round): albedo or a texture with seams and folds.
4. No further rebuild of the script-built bodies; prepare the CC0 route for the owner's decision.

**Environment builder**
1. W09: move the hanging, or the north-bench work positions, so no man stands inside the sheet (third round reported).
2. The missing overhead content (shafts, belts, hangers, the large duct; D048 item 7), so the haze can be re-fitted honestly.
3. Floor and aisle dirt (oil, litter, swarf, wear); the dark boxes in the State A aisle (fourth round): source them or remove them.

**Lighting and materials**
1. Remove the R001 per-camera haze density, or re-derive it independently (N4).
2. Treat the haze cut as provisional: fix the in-scatter source level, then re-fit one haze on all eight plates after the overhead lands, reporting the tour's far-field contrast (N3).
3. Keep the pass-10 flash geometry unless a refit beats it outside the non-identification band; then freeze the flash (N5). Look at R002's bright floor (frame 1.63).

**Machinery and props**
1. Piston-rod bench loads as a dense tangle, overlapping hands, with bright pistons (P08 still reads as a grid).
2. Trough heaps: grey metal with mixed sizes under the flash (R108 pale).

**Frontend / performance**
1. Ask the owner for a phone run on this build; it is the only thing between check 6 and a pass.
2. Find why bytes before the first view rose 1.99 -> 2.84 MB.

**Sim engineer / scorer owner**
1. A check-7 information line for `world/lighting/` and `world/materials/` values, fitted ones counted separately, per-camera values listed (N10 item 2).
2. A check-4 information line for whole-frame and top-third tone against the plate (asked in round 08; I measured it by hand again).
3. Calibration on State A alone (D039 option a) once the owner rules; check 3's State B arm (fifth round).

**Historian**
1. Evidence on the air and season of R001 and R108 (if any), so a per-photograph haze could be argued from the record rather than the fit.
2. The iron F0 ledger entry (D048 item 5).

**Chief architect**
1. Rule on N4 (R001 per-camera haze) and N3 (haze provisional until the overhead lands).
2. Put the character decision (D041 item 5) to the owner again, with this round's flat people score as evidence; and ask for the phone run.

### N14. What I did not finish or could not verify

- **No render with the old haze or with R001 at 1 x shop haze.** My haze and flash rulings rest on the builder's fit tables (`renders/dev/light/pass11/*.txt`), my tone statistics and my far-field measure, not on my own A/B renders.
- **The far-field contrast measure uses hand-placed rectangles** on five tour views. It shows the direction and size of the change, not a calibrated haze figure; I did not measure the plates' far-field contrast the same way.
- **One performance run** (the scored one, trusted at the first attempt). I did not run `check:perf`, `check:ui` or `check:photo` standalone, and made no Blender run.
- **The W02 arm fault**: I cannot tell from the image whether the forearms pass through the torsos or the hands are posed behind the back; either way the hands are not at the work.
- **One critic, one scale.** Changes of 0.08 per view are within the drift that round 07 estimated.
- **Blindness.** Before the picks I had read round 08's notes, D043 to D048 and the pass-11 fit tables, which describe the intended changes in words and numbers. Knowledge of the R001 NARA print from training cannot be excluded. No image other than the eight pairs was opened before the picks.
