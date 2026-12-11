# QA round 08: scorer output

- Commit: `5fc1e5a54d92a9b3e549aad43aba9ec6507a7a3b` (working tree had uncommitted changes)
- Date: 2026-12-11T23:15:22.797Z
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
| 4 | Lifelike visuals | 13.6 | FAIL | photo rubric 1.88 (8 photos), tour rubric 2.26 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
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

photo rubric 1.88 (8 photos), tour rubric 2.26 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.88 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.26 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 08; before picking had opened only renders/round-08/blind/P01..P08.png (no round-08 or round-07 render, no reference photo file, no progress snapshot, not pairs.json, not the key); no tone statistics run before the picks; had read round-07.md and D037-D042 text describing the renders in words; picks recorded in docs/qa/round-08.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-08/R001_A_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-08/R002_B_t1800_photo1914.png | 1.5 | 2 | 2 | 1.5 | 1.5 | 3 | 1.92 |
| R003 | renders/round-08/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R004 | renders/round-08/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-08/R108_A_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 2.5 | 1.83 |
| R110 | renders/round-08/R110_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | 1.83 |
| R111 | renders/round-08/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-08/R112_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-08/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-08/tour/W02_A_t1800_colour.png | 3840 | 2.25 |
| W03 | renders/round-08/tour/W03_A_t1800_colour.png | 3840 | 2.08 |
| W04 | renders/round-08/tour/W04_A_t1800_colour.png | 3840 | 2.25 |
| W05 | renders/round-08/tour/W05_A_t1800_colour.png | 3840 | 2.33 |
| W06 | renders/round-08/tour/W06_B_t1800_colour.png | 3840 | 2.42 |
| W07 | renders/round-08/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-08/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-08/tour/W09_B_t1800_colour.png | 3840 | 2.00 |
| W10 | renders/round-08/tour/W10_B_t1800_colour.png | 3840 | 2.25 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-10, after viewing renders of all ten waypoints at commit beb55af; approval hash 6efbec30186203d5..., waypoints now 6efbec30186203d5... (`npm run tour:hash`). 10 waypoints, bounding box X 520-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.8 %; waypoints inside the slice box 7 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 5fc1e5a54d: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 08; before picking had opened only renders/round-08/blind/P01..P08.png (no round-08 or round-07 render, no reference photo file, no progress snapshot, not pairs.json, not the key); no tone statistics run before the picks; had read round-07.md and D037-D042 text describing the renders in words; picks recorded in docs/qa/round-08.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R110 | left | 0.96 | left | no |
| P02 | R112 | right | 0.95 | right | no |
| P03 | R004 | left | 0.9 | left | no |
| P04 | R001 | right | 0.99 | right | no |
| P05 | R111 | left | 0.9 | left | no |
| P06 | R108 | right | 0.97 | right | no |
| P07 | R002 | right | 0.88 | right | no |
| P08 | R003 | left | 0.93 | left | no |

Not met:

- photo rubric >= 3.5: 1.88
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.26
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `675ff096-83f0-45ff-8c24-9174b31f4275` in this invocation (commit 5fc1e5a54d, 140 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 63 ms after the first view (first view 623 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 1.046 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.1 s (wall): proxies max 0, held max 14 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.651; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 147; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.3 % / 63.0 %; operations completed 26 / 28; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29031000: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29133400: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29031000: report window 28800000-29031000, units 9 (headless seed 1: 9 since the origin, 1075 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58323" ms left after the play check; resolved  |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 0 of 3189, max frame 100.00 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

4 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `b7ad2d6b-0147-4365-9ceb-dfe5d49722a5`, idle: peak competing load 2.74 cores, mean 1.58 (threshold 4 cores in any 5 s interval, 33 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 44274178 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 97 %, mean 82.8 % over 33 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: WindowServer (up to 0.17 cores, 33 interval(s)), Brave Browser (up to 0.12 cores, 8 interval(s)), Brave Browser He (up to 0.11 cores, 33 interval(s)), WhatsApp (up to 0.07 cores, 33 interval(s)), runningboardd (up to 0.06 cores, 4 interval(s)), Finder (up to 0.02 cores, 2 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1199 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 51.15 fps | mean of the slowest 1 % of 1199 frames; 99th-percentile figure 59.52 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.59 s | max(ready 371, first frame 384, world built 590) ms; 1987509 bytes before the view, minimum wire time 318 ms |
| total download streamed progressively | yes | 37885357 bytes after the first view | 1987509 bytes before the first view, 39872866 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 250 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 250 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 250 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1199 | 59.88 | 51.15 | 59.52 | 33.30 | 417 | 1038412 |
| webgpu medium | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 389 | 872643 |
| webgpu low | 60x | 1199 | 59.88 | 55.00 | 59.52 | 33.40 | 148 | 503081 |
| webgl2 medium | 60x | 1143 | 59.88 | 14.40 | 29.94 | 166.70 | 385 | 873487 |
| webgpu high | 1000x | 601 | 59.88 | 59.52 | 59.52 | 16.80 | 424 | 1030542 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1199 | 2 | 33.3 / 33.3 / 33.3 | 66 / 66 / 66 | 1117 / 1117 / 1117 | 0 | 0 | 0, 66 |
| webgpu medium | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu low | 60x | 1199 | 1 | 33.4 / 33.4 / 33.4 | n/a | n/a | 0 | 0 | 857 |
| webgl2 medium | 60x | 1143 | 34 | 33.2 / 33.4 / 166.7 | 1 / 4 / 306 | 33 / 83 / 5150 | 0 | 0 | 0, 3, 18, 20, 62, 70, 79, 87, 94, 104, 116, 119, ... |
| webgpu high | 1000x | 601 | 0 | n/a | n/a | n/a | 0 | 0 |  |

## Check 7: sourcing

Items passing: 704 of 704 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 479 of 479 name a source id that resolves in docs/sources.md (70 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 373 entries (sourced 141, gap 72, derived 9, estimate 148, fitted 3); estimate share 49.2 % of valued entries, derived 3.0 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 4024 numbers in world/layout/*.json: sourced 686 (17.0 %), estimate 3338 (83.0 %; 1224 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 83.0 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 330 files; 0 allowlisted hits)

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
- Check 4: photo rubric >= 3.5: 1.88
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.26
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 250 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 250 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted


---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5, high effort) on 2026-12-12. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/` or any holdout file, and I did not open the July 1914 magneto photographs. I ran `npm run score -- --round` **once** at `5fc1e5a` (exit 0; written 23:15 UTC). The "uncommitted changes" flag comes only from my untracked round files and renders; no tracked file was modified (`git status` before the run showed only `??` entries).

Order followed, the same as round 07 except for one change:
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px) and the ten tour waypoints (colour, 3840 px) with `npm run render`, without opening any image. All 18 sidecars record commit `5fc1e5a`, treeClean true, high/webgpu.
2. Made the pairs with `npm run blind:pairs -- --round 08 --photos R001,R002,R003,R004,R108,R110,R111,R112`. I opened only `renders/round-08/blind/P01..P08.png` and wrote `docs/qa/round-08.picks.md`. **Change from round 07:** I did not run `tone_stats` before the picks, so the picks were made with no numeric information at all.
3. Scored the eight renders against their plate crops: side-by-side sheets I made in the scratchpad from the camera files' `photoCrop`, kept out of the repo, with round-07 sheets for R001, R108, R003 and R004 beside them. Then scored the ten tour renders, with full-resolution crops of the men (`renders/round-08/critic/`).
4. Ran `scorer/ui/tone_stats.ts` on the round-08 renders (`renders/round-08/critic/tone_stats_round08.json`).
5. Wrote `round-08.visual.json`, ran the scorer, and read the key only through the scorer's table.
6. After the round, ran `npm run check:perf` **once more**, standalone, to test whether the WebGL2 figure repeats (N6). That run wrote only `scorer/out/check6_perf.json` (scratch, git-ignored) and a copy in my scratchpad. It is not part of the score.

### N1. Round 07 against round 08, as measured

| Check | R07 | R08 | R07 -> R08 |
|---|---|---|---|
| 1 Historical fit, fitted pace (average / lowest KPI) | 82.4 / 62.1 PASS | 82.4 / 62.1 PASS | 0 (no simulation input changed in value; CAL-04 relabelled CAL-08, same point) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 99.7 (B arm 7.10 < 8.32) | 99.7 (B arm 7.10 < 8.32) | 0; same failure, fourth round |
| 4 Visuals | 12.4 (photo 1.78, tour 2.17, fool 0 %) | **13.6** (photo 1.88, tour 2.26, fool 0 %) | +1.2 |
| 5 Interaction | 100, not excellent (1 frame > 100 ms) | 100, not excellent (0 frames > 100 ms; max 100.00 ms) | 0; excellent still withheld only by "supply effect only" on C4d and C4e |
| 6 Performance | 50.0 (3 of 6) | **66.7 (4 of 6)** | +16.7: the median now counts as the 60 Hz cap. See N6: this is a change in how the page times frames, not in frame cost |
| 7 Sourcing | 100 | 100 | 0; 70 source ids (68); layout numbers 3872 -> 4024, all attributed |
| **Overall (builders)** | **74.1** | **77.1** | **+3.0** (+2.8 from check 6, +0.2 from check 4) |

**Check 1, as the brief asks, quoted at both paces:** **82.4 at the fitted pace (0.75, on its bound; PASS)** and **60.4 at neutral pace 1.0 (lowest KPI 0.0; would FAIL)**. At neutral pace, magneto_B misses by 37.8 % on units, 60.8 % on labour and 60.7 % on interval. magneto_A scores 100 on all three. D039 item 2 is right to quote both figures. The fitted pace is absorbing State B work content that has no source; it is not measuring workers.

**Regressions, stated as prominently as the gains:**
- **R108 lighting regressed (2 -> 1.5).** The pan flash made the frame 1.22 times the plate (round 07: 0.82). The hanging behind the men, black on the plate, now prints mid-grey with streaks: top third 0.278 against 0.187; top/near field 1.61 against 1.01 (round 07: 0.95). Details in N3.
- **WebGL2 medium 1 % low fell from 42.80 to 14.40 fps** in the scored run, with 34 hitches over 25 ms and a worst frame of 166.7 ms; round 07 had 2 hitches and 33.1 ms. My repeat run gave 30.0 fps and 12 hitches. No budget covers WebGL2, so the score cannot see it. D041's trusted run measured 59.5 fps here **before** lighting pass 9 and machinery pass 6, so the drop arrives with D042's contents or bake.
- **The desktop budget pass did not repeat.** In my standalone repeat, WebGPU high had a 1 % low of about 23.5 fps (30 frames over 25 ms, worst 66.7 ms). That run was not busy by the rule: peak 3.83 competing cores, mean 1.63; the scored run had peak 2.74, mean 1.58. The scored 51.15 fps is a trusted measurement. It is not a robust margin.
- **Camera-pass triangles** on medium rose from 797k to 873k (+9.5 %), on high from 1.00 M to 1.04 M. Draw calls are within ±25 of round 07.
- Unchanged failures: the check 3 State B arm (fourth round), phone record stale (250 inputs changed), fool rate 0 of 8.

**Gains:** the round-07 "shirtless" men are gone. The State A crew wears jackets. The W04 broken-neck carry is fixed. The troughs are heaped. R003, R111 and R112 are no longer 1.65 to 3.8 times too bright. Overall people rose from 1.39 to 1.56 and props from 1.81 to 2.00 (over 18 images).

### N2. Check 4 per view

Per-criterion means over all 18 images, round 07 -> round 08: geometry 2.08 -> 2.06; materials 1.81 -> 1.83; lighting 2.03 -> 2.14; **people 1.39 -> 1.56**; **props 1.81 -> 2.00**; period 2.86 -> 2.94. Over the 8 photos: people 1.38 -> 1.50, props 1.44 -> 1.69, lighting 1.69 -> 1.81, geometry and materials unchanged.

| View | R07 mean | R08 mean | Change | What moved |
|---|---|---|---|---|
| R001 | 1.75 | 2.00 | +0.25 | people 1 -> 1.5 (no bare backs, jackets present); props 1.5 -> 2 (heaped troughs mid and far); period 2.5 -> 3 |
| R002 | 1.92 | 1.92 | 0 | composition still does not correspond |
| R003 | 1.75 | 1.83 | +0.08 | lighting 1.5 -> 2 (frame 1.65 -> 0.76 of the plate) |
| R004 | 2.08 | 2.08 | 0 | unchanged |
| R108 | 1.75 | 1.83 | +0.08 | people 1 -> 1.5, props 1.5 -> 2, **lighting 2 -> 1.5** |
| R110 | 1.75 | 1.83 | +0.08 | props 1 -> 1.5 (bench loads exist, primitive) |
| R111 | 1.67 | 1.75 | +0.08 | lighting 1 -> 1.5 (frame 3.76 -> 1.04) |
| R112 | 1.58 | 1.75 | +0.17 | lighting 1 -> 1.5 (frame 3.19 -> 1.54), props 1 -> 1.5 |
| Tour | 2.17 | 2.26 | +0.09 | W01 +0.17, W02 +0.42, W03 +0.17, W04 +0.17, W05 +0.08, W09 -0.17 (scale; the fault I mark there was already in round 07, see N4), others 0 |

The figures are one judge's scale. Round 07 put inter-rater drift at 0.1 to 0.2 per view. Changes of +0.08 are within it; R001 (+0.25), R112 (+0.17) and W02 (+0.42) are beyond it.

**Absolute tone, render against plate** (median printed luma, `tone_stats`; round 07 figures from `renders/round-07/critic/tone_stats_round07.json`):

| View | Frame R07 | Frame R08 | Top third R08 (render / plate) | Top / near field, render (plate) | Bottom third R08 (render / plate) |
|---|---|---|---|---|---|
| R001 | 0.45 | 0.63 | 0.48 | 2.97 (5.23) | **0.62** |
| R002 | 1.23 | 0.90 | 0.74 | 0.82 (1.04) | 1.02 |
| R003 | 1.65 | 0.76 | 0.57 | 0.76 (1.22) | 0.88 |
| R004 | 1.04 | 0.91 | 1.04 | 1.07 (1.00) | 0.85 |
| R108 | 0.82 | **1.22** | **1.49** | **1.61 (1.01)** | 0.96 |
| R110 | 1.07 | 1.18 | 1.38 | 0.92 (0.61) | 1.10 |
| R111 | 3.76 | 1.04 | **1.83** | **2.21 (1.15)** | 0.91 |
| R112 | 3.19 | 1.54 | **3.48** | **3.09 (0.84)** | 0.97 |

The per-photograph exposure of D038 fixed whole-frame density. The remaining error sits in the **top third**: a bright, regular roof with glazing and domed lamps, where R108, R111 and R112 show a dark tangle or a black hanging. In R001 the error is the other way round: the top is too dark and the near troughs are too dark (N3).

### N3. Judgement 1: the pan flash on R001 and R108

**R001: closer to the plate in some places, and not only brighter.**
- Gains: the faces and the front of the near men are now lit frontally, as on the plate. The whole frame rose from 0.45 to 0.63 of the plate. Top/near field rose from 2.69 to 2.97, still against the plate's 5.23.
- Two things got worse or stayed wrong:
  - (a) **The cutoff darkens the troughs the plate shows brightest.** The bottom third prints at 0.051 against the plate's 0.082 (0.62). In the crop (`renders/round-08/critic/R001_troughs_crop.png`) the nearest troughs are near-black boxes with a few speckles; on the plate the nearest trough of washers is the brightest foreground texture. The 34-degree cutoff was fitted on a hand, a disc and the trough rim. It shades the very region the blind viewer looks at first.
  - (b) **Light shirts under charge 42 clip to flat white** with no fold or shading (`R001_near_men_crop.png`). The plate's light garments (sleeves, apron) keep texture. The palette (D042 item 2) and the charge were fitted together on zone values; neither can create fold detail that the mesh does not have.
- Net: R001 rubric 1.75 -> 2.00. People and props carry that gain; lighting stays at 2.

**R108: brighter, and on balance not closer. The brighter frame is a regression in lighting.**
- The men are a little better lit: the builder's own face figure moved from -1.49 to -1.05 stops.
- But the frame went from 0.82 to 1.22 of the plate. The error is about the same size with the sign reversed.
- The plate's most distinctive feature, the black hanging behind the men, now prints grey with vertical streaks: top third 1.49 times the plate.
- The builder's own record in `world/lighting/shop_se.json` already gives the clipped share at 0.0161 against the plate's 0.0011, about 15 times. D042 accepted this "for now, to be judged by the critic". **My judgement: the R108 pan setting as merged is a regression in lighting and should not stand.**
  - Hold the charge at the round-07 level, or find out why the hanging brightened. The pan at 0.6 m above the lens at charge 9.75 should not reach a hanging several metres behind the men at that level. It may be the new bake rather than the flash. I could not separate the two without a render at the old setting, which I did not make.
- R108 rubric 1.75 -> 1.83: people +0.5 and props +0.5 outweigh lighting -0.5.

### N4. Judgements 2 and 3: contents, bench loads and the men

**Trough contents (machinery pass 6): they read as on the plates in the middle distance, not up close.**
- W01, W05 and the far troughs of R001 now show heaped small parts with point highlights and a brass tint. That is a real gain in props: W05 props 2.5, W01 2.5.
- In R108 the heaps are chalk-pale and uniform. The plate's washers are mid-grey with specular points.
- In R001 the nearest troughs print near-black because of the flash cutoff (N3).
- In W05 at 1 to 2 m the heaps are a flat scatter of identical chips.
- **D042 item 6, the display fill of 0.8 + 0.2 x sim fill, means the trough you see is not the sim's trough.** It hides a trough draining, which is the one supply event a visitor can watch (C4e). It is accepted "for one round", and this is that round. It should not survive into round 09.

**Bench loads (R110 to R112, W09): they do not read as on the plates.**
- They are identical dark cylinders on a thin stick with a small block on top, set out in a regular grid (`renders/round-08/critic/W09_bench_loads.jpg`). They read as chess rooks or weights.
- The plates show bright pistons with connecting rods standing and lying in a tangle, overlapping men's hands.
- They raise props from 1 to 1.5 on R110 and R112 only because something now stands on the bench.
- W09 already showed the same blocks in round 07, so pass 6 extended an existing primitive rather than modelling the assembly.

**The men, now flash-lit:**
- **Faces.** Still painted and faceted at tour distance: W05 near men have black-stroke brows, painted eyes and visible facets on the jaw; W04 is the same.
- **Black faces in the matched views.** Several faces now print near-black in photo1914: R003's centre man (`R003_substitute_motion.png`: a black mask under the cap between brilliant white sleeves), one man in R108 and one in R001.
  - This is what follows from combining S161's 40:1:0 response with skin "with less blue" (D042 items 1 and 2). Ruddy skin does print dark on an ordinary plate.
  - But the eight plates show faces lighter than the dark coats. A brilliant shirt next to a black face is a combination no plate here shows.
  - Either the plate was not an ordinary plate, or the skin albedo in blue is too low. The lighting owner should test the faces as one of the fitted surfaces, not only the shirts.
- **Clothing.**
  - Per-state outfits work: State A is now mostly dark jackets (W01, W02, W03), and State B has aprons and waistcoats.
  - Every garment is still fold-free and evenly shaded. Under the flash, light shirts clip to white.
  - Caps are oversized and plate-like, with a bright crown (R001, R108, W05).
  - No knit cap or bowler is visible in any matched view, though D041 sets 10 % and 7 % for State A.
- **Clones.**
  - W02: a row of a dozen jacketed men in the same lean with the same splayed knees.
  - W03: five men in the same pose holding the same tool (below).
- **Substitute motions at brace stations (D041 item 2): they read as men holding tools in the air.**
  - In W03 (`renders/round-08/critic/W03_left.jpg`) five adjacent men hold a geared driver upright at chest height. The bit hangs below their hands and touches no flywheel. Each man's other hand floats beside the crank.
  - The flywheels in front of those five men are bare discs with no magnets, while the men further right work on wheels already carrying magnets. I could not tell from the image alone whether this shows the sim's stage table correctly.
  - In R003 the substitute driver is held with both fists at chin level, so the face is framed by the tool. The exclusion rule exists to prevent exactly this.
  - In W05 the near men hold hand braces that dangle in the air beside the work.
  - So the exclusion replaced one visible fault (a hand over the face) with another (a tool not on the work). Per D041 the motion also no longer matches the tool the inspector names. D039 item 6 records geared driver against brace as an open conflict, with the new evidence leaning towards the brace. The stations now show the side the evidence leans against.
- **Fixed since round 07:**
  - The W04 carry is fixed: the man holds the flywheel at its rim, head bowed, with no broken neck (`renders/round-08/critic/W04_near.jpg`).
  - The R003 mannequin far row is gone.
  - Shirts no longer read as bare skin in R001 or R108. They still do on the near men of R003 and R002, with a pale, smooth, fold-free back.
- **Existing fault not reported in round 07.** At W09 (`renders/round-08/critic/W09_hanging.jpg`), at least five men at the far bench stand with their heads and upper bodies inside the hanging tarpaulin; only legs and hands show below it. The same men were inside it in the round-07 render. The hanging and the work positions intersect.
- **People score: 1.56 over 18 images (1.39 in round 07).** The rise is real and comes from data fixes: outfits per state, exclusions, the carry. Faces, cloth and caps, the structural causes named in round 07 N4, are unchanged. D041's finding that script-built characters do not reach the bar stands. I agree with it.

### N5. Judgement 4: the three largest remaining gaps, ranked by rubric cost

Cost = shortfall from 3.5 (the pass line) per image, averaged over the 18 scored images:

1. **The men: people 1.56, a shortfall of 1.94 per image. They also cost about 0.5 of materials through untextured cloth.**
   - Painted, faceted faces; fold-free cloth that clips to white under the flash; plate-like caps; cloned poses; tools held in the air.
   - In the blind test they decided the pair at 0.99 (P04, R001) and 0.93 (P08, R003).
   - Only the change of approach in D041 item 5 (ready-made CC0 clothed characters with sculpted heads) can close this. It waits on the owner.
2. **Surfaces too clean and too uniform: materials 1.83, a shortfall of 1.67.**
   - Even plank floors with no oil, litter, swarf or wear (all views, and the main giveaway in P01, P02, P06 and P07).
   - Primitive part shapes on the benches.
   - Uniform trough chips.
   - Even, unweathered paint on the structure.
3. **Density and composition: props 2.00 and geometry 2.06, shortfalls of 1.50 and 1.44.**
   - Every plate is packed: men overlapping, parts heaped, the overhead a tangle.
   - Every render is spaced, ordered and open: an even man spacing, a clean aisle, a regular row of domed lamps and a bright glazing band. The bright overhead is also the remaining lighting error (top third 1.4 to 3.5 times the plate in R108, R110 to R112).
   - Three matched compositions do not correspond to their plates:
     - R002: the subject differs.
     - R108: the men are too small and too far right, with dark boxes in the aisle (third round).
     - R004: the racks sit at the side where the plate has them in the centre.

Lighting as such (2.14, shortfall 1.36) is now fourth. Period (2.94) is not the limiting criterion.

### N6. Check 6 and whether the run is trusted

**Trusted by the rule.** Peak competing load was 2.74 cores and mean 1.58 over 33 samples, against a threshold of 4. No other agent was running. Brave Browser (about 0.7 core), WindowServer and Ghostty were the largest outside processes. Whole-GPU utilisation was 83 % mean and 97 % peak, own rendering included (information only).

- **Why check 6 rose from 50.0 to 66.7.** The desktop median is 59.88 fps in both rounds. Round 07 failed it because 1.58 % of frames were faster than 0.9 x the period. Round 08 has 0.00 %, because the page now times frames from the rAF timestamp (D040 item 6). The scorer rule did not change; the measurement it reads did.
  - Round 07 N6 judged the old failure a technicality of the timing, and the measured median confirms it. So I accept the pass as a correct reading, but **not as a performance gain**.
- **The desktop 1 % low is met (51.15 fps), with a thin and unstable margin.**
  - My standalone repeat, also not busy by the rule (peak 3.83, mean 1.63), gave about 23.5 fps on WebGPU high with 30 hitches. I computed this from the raw frame times as the mean of the slowest 1 %; my method gives 50.5 for the scored run against the scorer's 51.15, so the figures are comparable.
  - WebGPU medium and low were clean in both runs (59.5 fps).
  - The hitches move between runs. I cannot say from two runs whether the repeat was disturbed or the scored run was lucky. The frontend should find the source of the 33 to 67 ms frames on high, which round 07 did not have at this count.
- **WebGL2 medium regression** (N1): 1 % low 42.80 -> 14.40 (repeat: 30.0), 34 hitches, worst frame 166.7 ms. This is the fallback renderer that phones and older browsers use. Before D042 it was 59.5 (D041's trusted run).
- **Phone: not measured.** The only record is from build `df1c81c`, with 250 inputs changed since. A new owner run is needed.
- First view 0.59 s, 1.99 MB before it, 39.87 MB in total on high. Both met.

### N7. Judgement 5: other regressions, and what I think is wrong in D038 to D042

1. **(Guardrail 1, applied to check 4; disclosed, not hidden.) The matched-view lighting is now fitted per photograph to the plates the blind test and the rubric compare against.**
   - D038 fits an exposure key per plate. D042 fits a pan model per plate: charge, height and cutoff, with side and softness held but not constrained by data. The builder's notes say so.
   - R001's charge rose from 3 to 42, a factor of 14. Across views the flash strength spans 0.35 to 42 (120 times) for photographs taken with the same kind of apparatus.
   - R004 keeps a point flash because the pan "harmed" it. Choosing the model form per plate by its effect on that plate is selecting an input by the output.
   - None of this is KPI leakage, and each value is marked estimate or fitted. But the matched views' lighting criterion now partly measures the fit. The unfitted tour is the honest control: tour lighting is 2.40, the photos 1.81.
   - Recommendations:
     - one pan geometry for all flash-lit plates (height, cutoff and softness shared), with only the charge per plate;
     - residuals reported on surfaces held out of the fit;
     - R004 on the same model, with its harm reported.
2. **(D042 item 4) Two flash forms in one model is not a result.** D042 says this itself. The decision should set a date or a condition for resolving it.
3. **(D042 items 1 and 2) Sourced response plus adjusted skin gives black faces** (N4). The response is now sourced (good, and it closes D039 item 5). The skin albedo change was tuned with shirts as targets, not faces. Test faces as a fitted surface.
4. **(D042 item 6) The display fill decouples the trough from the simulation.** CLAUDE.md section 1 says the world is a view of the sim. Here it is not, for the one supply buffer a visitor can watch. One round is up.
5. **(D041 item 2) The substitute motions contradict the evidence and the inspector** (N4). A brace clip held below the chin (D041's own fix) should come before more contents work. Until then, prefer `fasten.wrench` (a neutral motion) over the geared driver as the first substitute, because D039 leans away from the geared driver.
6. **(Guardrail 2) Unsourced character parameter.**
   - `assets/char/char.worker.variants.json` `palettes.skin` gives about 11 % of men the two darkest skin tones (weights 1.8 of 15.8).
   - I found no ledger source for the skin-tone distribution, and none of the eight plates shows such a share.
   - My understanding (from general historical literature, not checked against `docs/sources.md`) is that the 1914 Highland Park workforce was overwhelmingly European immigrant and native white, and that Ford hired African American workers in numbers mainly from about 1919. If so, the share is high for both states.
   - This is for the historian to source and settle in either direction, like every other parameter. It is not a call for me to make.
7. **(D040 item 2) Check 5 was changed by the chief architect "through its owner" before Dennis ruled, against D037 item 7.**
   - I read the effect: stricter, no threshold changed, and the new phase fails the old paused open.
   - I see no weakening. But the process exception should be confirmed or reverted by Dennis, as D040 itself offers.
8. **(D039) Agreed.** No per-state pace. Both check-1 figures quoted. Option (a), calibrating on State A alone, is the right recommendation and is still open for the owner. I add one figure: at neutral pace, State A scores 100 on all three KPIs. That supports (a) directly.
9. **(D038) Agreed** on the per-plate exposure key as a property of each photograph: one number, fitted on the near field only. It fixed R111, R112 and R003 without touching the scene.
10. **Dark boxes in the State A aisle** (R108, W01) are still unexplained after three rounds.

### N8. Blind test against the key (read only through the scorer's table)

| Pair | Photo | My pick | Real | Confidence | Fooled |
|---|---|---|---|---|---|
| P01 | R110 | left | left | 0.96 | no |
| P02 | R112 | right | right | 0.95 | no |
| P03 | R004 | left | left | 0.90 | no |
| P04 | R001 | right | right | 0.99 | no |
| P05 | R111 | left | left | 0.90 | no |
| P06 | R108 | right | right | 0.97 | no |
| P07 | R002 | right | right | 0.88 | no |
| P08 | R003 | left | left | 0.93 | no |

- **8 of 8 correct; fool rate 0 %.** Mean confidence was 0.935, against round 07's 0.934.
- What gave the renders away, in order:
  1. clean, even floors and aisles (all eight);
  2. a regular row of domed lamps and a bright glazing band (P02, P03, P05);
  3. men spaced apart where the plates pack them (P01, P07, P08);
  4. doll-like men with clipped white shirts and plate caps (P04);
  5. a pale shirt reading as a bare back (P08).
- The three least certain pairs (R002 0.88; R004 and R111 0.90) are the smallest or darkest images, where the whole-frame tone now matches. Tone is no longer the giveaway; contents and order are.

### N9. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail; CAL-08 on all three bounds |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B arm below noise for the fourth round |
| 4 | **FAIL** | 13.6; photo 1.88, tour 2.26, fool 0 %, 8 of 20 photos |
| 5 | **PASS** | 13 of 13; not excellent (supply effect only) |
| 6 | **FAIL** | desktop met in the scored run (not met in my repeat); phone stale; WebGL2 regression |
| 7 | **PASS** | 704 of 704; leakage clean (0 in 330 files; my own grep of every changed text file outside docs/ and scorer/ since round 07 (from 88 changed paths) for the 12 target values and the chassis headline phrases: 0 hits) |

**Slice 1 does not pass its gate** (checks 4 and 6).

### N10. Highest-value fixes per role (ranked)

**Crowd builder**
1. Brace clip held below the chin, so brace stations show a brace on the work. Until then, `fasten.wrench` as the first substitute. Desynchronise clip phase and posture per man (W02, W03 clones).
2. Skin albedo in blue raised until faces print lighter than dark coats under the sourced response. Tested as a fitted surface with the lighting owner.
3. Visible knit caps and bowlers in State A at the D041 weights. Smaller cap peaks.
4. Then the owner's decision on CC0 characters (D041 item 5); no further rebuild of the script-built bodies.

**Lighting and materials**
1. R108: revert or re-fit the pan charge so the hanging prints black again. Say whether the bake or the flash brightened it.
2. One pan model for all flash-lit plates (shared geometry, charge per plate, held-out residuals), R004 included. R001's cutoff must not blacken the near troughs (bottom third 0.62 of the plate).
3. Overhead: the top thirds of R108 and R110 to R112 are 1.4 to 3.5 times the plate. Grime on the glazing, dimmer lamp domes, more overhead clutter rather than exposure.

**Environment builder**
1. W09: move the hanging, or the work positions, so the men are not inside the tarpaulin.
2. Floor and aisle dirt: oil, litter, swarf and wear on the planks. Clean floors give away every blind pair.
3. Dark boxes in the State A aisle (R108, W01): source them or remove them (third round).

**Machinery and props**
1. Piston and rod assemblies as recognisable parts (rod with big end, bright piston) in irregular heaps and lying stock. No grid.
2. Trough geometry or a sourced capacity, so the display fill mapping (D042 item 6) can be removed this round.
3. Trough heaps with mixed sizes and grey metal under the flash (R108's are chalk-white).

**Frontend / performance**
1. WebGL2 medium: find the 33 to 167 ms hitches (1 % low 42.8 -> 14.4). Bisect between D041 and D042.
2. WebGPU high hitches (30 in my repeat). Make the desktop 1 % low reproducible across runs.
3. Ask the owner for a phone run on this build.

**Sim engineer / scorer owner**
1. Calibration on State A alone (D039 option a) as soon as the owner rules. Check 3's State B arm against the binding set (proposal already recorded).
2. A check-4 line in the round file for whole-frame and top-third tone against the plate. This round I measured it by hand again.

**Historian**
1. Source the skin-tone distribution of the 1913 and 1914 workforce (N7 item 6).
2. Sourced trough capacity (D042 item 6). The Engineering Magazine pages for tool and pitch (D039 item 4).

**Chief architect**
1. Rule on R108's flash (N3) and on one flash model for all plates (N7 item 1).
2. Put the CC0 character question to the owner. It is the largest gap (N5 item 1) and the only route out of it.

### N11. What I did not finish or could not verify

- **No render at the old R108 flash setting**, so I cannot say whether the grey hanging comes from the flash or from the new bake.
- **Two performance runs only.** I cannot say which of them is typical. I did not run `check:photo` or `check:ui` standalone, and made no Blender run.
- **W03 bare flywheels.** I did not check against the sim's stage table whether bare flywheels in front of the run-down men are correct.
- **Skin tones (N7 item 6).** The historical point is from general knowledge, not from the ledger; it is flagged for the historian, not asserted.
- **One critic, one scale.** Changes of 0.08 per view are within the drift that round 07 estimated.
- **Blindness.** Before the picks I had read round 07's notes and D037 to D042, which describe the intended changes in words (white shirts, flash, troughs). Knowledge of the R001 NARA print from training cannot be excluded. No image other than the eight pairs was opened before the picks.
