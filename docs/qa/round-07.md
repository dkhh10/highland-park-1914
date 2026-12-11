# QA round 07: scorer output

- Commit: `8b3ff31e0b26a4742823d447056427bcd341ba97` (working tree had uncommitted changes)
- Date: 2026-12-11T18:26:51.857Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score -- --round` (scorer v0.5). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged". `worker.both.variability.spread` = 0.5 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged". `worker.both.allowance.share` = 0 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 82.4 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 99.7 | PASS | 1 failure line(s), see below |
| 4 | Lifelike visuals | 12.4 | FAIL | photo rubric 1.78 (8 photos), tour rubric 2.17 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 50.0 | FAIL | 3 of 6 budgets met; desktop NOT met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **74.1** | |  |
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

photo rubric 1.78 (8 photos), tour rubric 2.17 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.78 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.17 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 07; before picking had opened only renders/round-07/blind/P01..P08.png (no round-07 render, no reference photo file, no progress snapshot, not the key); had run scorer/ui/tone_stats.ts beforehand and seen numeric tone medians only (no image); picks recorded in docs/qa/round-07.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-07/R001_A_t1800_photo1914.png | 2 | 1.5 | 2 | 1 | 1.5 | 2.5 | 1.75 |
| R002 | renders/round-07/R002_B_t1800_photo1914.png | 1.5 | 2 | 2 | 1.5 | 1.5 | 3 | 1.92 |
| R003 | renders/round-07/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R004 | renders/round-07/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-07/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 1 | 1.5 | 2.5 | 1.75 |
| R110 | renders/round-07/R110_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1.5 | 1 | 3 | 1.75 |
| R111 | renders/round-07/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1 | 1.5 | 1.5 | 3 | 1.67 |
| R112 | renders/round-07/R112_B_t1800_photo1914.png | 1.5 | 1.5 | 1 | 1.5 | 1 | 3 | 1.58 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-07/tour/W01_A_t1800_colour.png | 3840 | 2.25 |
| W02 | renders/round-07/tour/W02_A_t1800_colour.png | 3840 | 1.83 |
| W03 | renders/round-07/tour/W03_A_t1800_colour.png | 3840 | 1.92 |
| W04 | renders/round-07/tour/W04_A_t1800_colour.png | 3840 | 2.08 |
| W05 | renders/round-07/tour/W05_A_t1800_colour.png | 3840 | 2.25 |
| W06 | renders/round-07/tour/W06_B_t1800_colour.png | 3840 | 2.42 |
| W07 | renders/round-07/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-07/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-07/tour/W09_B_t1800_colour.png | 3840 | 2.17 |
| W10 | renders/round-07/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-10, after viewing renders of all ten waypoints at commit beb55af; approval hash 6efbec30186203d5..., waypoints now 6efbec30186203d5... (`npm run tour:hash`). 10 waypoints, bounding box X 520-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.8 %; waypoints inside the slice box 7 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 8b3ff31e0b: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 07; before picking had opened only renders/round-07/blind/P01..P08.png (no round-07 render, no reference photo file, no progress snapshot, not the key); had run scorer/ui/tone_stats.ts beforehand and seen numeric tone medians only (no image); picks recorded in docs/qa/round-07.picks.md before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R110 | left | 0.97 | left | no |
| P02 | R108 | left | 0.95 | left | no |
| P03 | R001 | left | 0.99 | left | no |
| P04 | R112 | left | 0.95 | left | no |
| P05 | R002 | right | 0.88 | right | no |
| P06 | R004 | right | 0.85 | right | no |
| P07 | R003 | left | 0.93 | left | no |
| P08 | R111 | right | 0.95 | right | no |

Not met:

- photo rubric >= 3.5: 1.78
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.17
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `17147d13-c0d4-41b9-847d-5353dd203090` in this invocation (commit 8b3ff31e0b, 77 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | default open (no t0) is warm: clock at or past the warm-up length, units in progress on the line: t = 28800000 ms (warm-up 28800000 ms from the scenario), start warm, units drawn from the sim view 43, KPI ledger in process not published while paused; units drawn = units in process (sim ledger): drawn 19, sim in process 19; workers drawn: 14 workers drawn; a unit moved along the line in 1 simulated minute: unit 0 moved 1.118 m; chain dogs drawn from the sim odometer: 88 dogs; units drawn at their build stage (stage table, op.end events): 7 stages for 22 of 22 units; sprockets turn with the simu |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.649; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 148; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.3 % / 63.0 %; operations completed 26 / 28; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 1 at t0 = 63.2 min; sim accepted the command: ok; simulation state diverges from the no-change run: b19b218b63f972f1 vs 62e1b96e0e735740; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magneto.B.s01.tray.magnets.window, kpi-parts-arrived-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's Kpi |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29076800: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29134600: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29076800: report window 28800000-29076800, units 10 (headless seed 1: 10 since the origin, 1076 since t = 0), data-measuring ""; figures update as time runs: 71 figures changed; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport; each KPI has a D |

KPI panel rows that changed against the no-change run after 2 simulated minutes (what-if capabilities; C4d and C4e pass on these rows, QA round 04 C5):

- C4a: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total, kpi-interval.window, kpi-interval.total, kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-units.window, kpi-units.total, kpi-workers.window, kpi-workers.total, kpi-bottleneck.window, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s04.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.total, kpi-parts-stock-magneto.B.s10.trough.magnet_clamp.window, kpi-parts-stock-magneto.B.s10.trough.magnet_clamp.total, kpi-parts-stock-magneto.B.s10.trough.clamp_screw.window, kpi-parts-stock-magneto.B.s10.trough.clamp_screw.total, kpi-parts-stock-magneto.B.rack.finished.window, kpi-parts-stock-magneto.B.rack.finished.total, kpi-parts-arrived-magneto.B.rack.finished.window, kpi-parts-arrived-magneto.B.rack.finished.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s05, kpi-station-magneto.B.s06, kpi-station-magneto.B.s07, kpi-station-magneto.B.s08, kpi-station-magneto.B.s10, kpi-station-magneto.B.s12, kpi-station-magneto.B.s13, kpi-station-magneto.B.s14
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

**C4e: supply effect only.** Evidence: recorded values (panel values recorded by the capability script); seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, t0 per seed 63.2, 63.0, 62.0, 63.0, 62.0, 63.0, 63.0, 63.0, 63.0, 64.0 min. Supply rows that changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magneto.B.s01.tray.magnets.window, kpi-parts-arrived-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01.

No flow row changed in the browser run or on average over the seeds.

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 1 of 3081, max frame 112.70 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

3 of 6 budgets met; desktop NOT met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `7a98ca42-4ab9-4621-93e4-81183f58d940`, idle: peak competing load 3.12 cores, mean 1.92 (threshold 4 cores in any 5 s interval, 33 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 43465057 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 89 %, mean 80.2 % over 33 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: runningboardd (up to 0.14 cores, 33 interval(s)), ghostty (up to 0.14 cores, 33 interval(s)), Brave Browser (up to 0.13 cores, 6 interval(s)), WindowServer (up to 0.07 cores, 33 interval(s)), WhatsApp (up to 0.05 cores, 12 interval(s)), Brave Browser He (up to 0.04 cores, 2 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | NO | 59.88 fps | 1201 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; NOT counted as 60: the cap is not shown (median 16.70 ms, 1.58 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 51.02 fps | mean of the slowest 1 % of 1201 frames; 99th-percentile figure 54.05 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.57 s | max(ready 384, first frame 395, world built 566) ms; 1877683 bytes before the view, minimum wire time 300 ms |
| total download streamed progressively | yes | 37443379 bytes after the first view | 1877683 bytes before the first view, 39321062 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 221 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 221 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 221 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1201 | 59.88 | 51.02 | 54.05 | 25.10 | 432 | 1002617 |
| webgpu medium | 60x | 1201 | 59.88 | 51.12 | 54.64 | 22.30 | 367 | 797055 |
| webgpu low | 60x | 1201 | 59.88 | 52.87 | 54.05 | 20.80 | 145 | 494127 |
| webgl2 medium | 60x | 1199 | 59.88 | 42.80 | 49.26 | 33.10 | 367 | 790695 |
| webgpu high | 1000x | 600 | 59.88 | 43.86 | 51.02 | 32.30 | 434 | 998826 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1201 | 1 | 25.1 / 25.1 / 25.1 | n/a | n/a | 1 | 19 | 1198 |
| webgpu medium | 60x | 1201 | 0 | n/a | n/a | n/a | 0 | 15 |  |
| webgpu low | 60x | 1201 | 0 | n/a | n/a | n/a | 0 | 28 |  |
| webgl2 medium | 60x | 1199 | 2 | 27.7 / 30.4 / 33.1 | 1107 / 1107 / 1107 | 18482 / 18482 / 18482 | 1 | 73 | 51, 1158 |
| webgpu high | 1000x | 600 | 1 | 32.3 / 32.3 / 32.3 | n/a | n/a | 0 | 29 | 63 |

## Check 7: sourcing

Items passing: 704 of 704 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 479 of 479 name a source id that resolves in docs/sources.md (68 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 373 entries (sourced 141, gap 72, derived 9, estimate 148, fitted 3); estimate share 49.2 % of valued entries, derived 3.0 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 3872 numbers in world/layout/*.json: sourced 686 (17.7 %), estimate 3186 (82.3 %; 1072 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 82.3 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 324 files; 0 allowlisted hits)

Scanned: sim/, ui/, world/, assets/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 38 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, 0 entries.


Fitted values (D007 d): `worker.both.pace.factor` = 0.75 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.variability.spread` = 0.5 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.allowance.share` = 0 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d).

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
| background_se.json | 1072 | 0 | 1072 (1072) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 7 | 0 | 7 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 1400 | 66 | 1334 (0) | 0 (0) | 4.7 % | 95.3 % | 0.0 % | 95.3 % |
| magneto_A.json | 353 | 155 | 198 (0) | 0 (0) | 43.9 % | 56.1 % | 0.0 % | 56.1 % |
| magneto_B.json | 260 | 48 | 212 (0) | 0 (0) | 18.5 % | 81.5 % | 0.0 % | 81.5 % |
| magneto_B_early.json | 304 | 48 | 256 (0) | 0 (0) | 15.8 % | 84.2 % | 0.0 % | 84.2 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 422 | 369 | 53 (0) | 0 (0) | 87.4 % | 12.6 % | 0.0 % | 12.6 % |
| **all** | 3872 | 686 | 3186 (1072) | 0 (0) | 17.7 % | 82.3 % | 0.0 % | 82.3 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.78
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.17
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: desktop.median (desktop median >= 60 fps (1440p)) not met: 59.88 fps; 1201 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; NOT counted as 60: the cap is not shown (median 16.70 ms, 1.58 % of frames faster than 0.9 x period)
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 221 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 221 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5, high effort) on 2026-12-11. I did not edit the generated content above. I built none of the scored work, did not read `eval_private/` or any holdout file, and did not open the July 1914 magneto photographs. I ran `npm run score -- --round` **once** at `8b3ff31` (exit 0, about 7 minutes, 18:19 to 18:27 UTC). The "uncommitted changes" flag comes only from my untracked round files and renders; no tracked file was modified. Check 6 called its run idle (peak competing load 3.12 cores, mean 1.92), so the rule gave no reason to re-run; see N6 for what was running.

Order followed:
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1) and the ten tour waypoints (colour, 3840 px) with `npm run render`, without opening any image.
2. Ran `scorer/ui/tone_stats.ts` on those renders (numbers only, no image opened; disclosed in the picks file).
3. Made the pairs with `npm run blind:pairs -- --round 07 --photos R001,R002,R003,R004,R108,R110,R111,R112`, opened only `renders/round-07/blind/P01..P08.png`, and wrote `docs/qa/round-07.picks.md`.
4. Scored the eight renders against their plate crops (side by side, my own ffmpeg crops from the camera files' `photoCrop`) and the ten tour renders, with full-resolution crops of the men.
5. Wrote `round-07.visual.json`, ran the scorer, read the key only through the scorer's table.
6. Ran my own warm-open probe (headless Chrome on the scorer's harness; screenshots and frame log; `renders/round-07/critic/`).

R006 is not in this round: D020 and `docs/research/matched_cameras_slice1.md` section 5 rule it circular. The eight cameras are all slice 1 can have.

### N1. Rounds 05 to 07 side by side, as measured

| Check | R05 | R06 | R07 | R06 -> R07 |
|---|---|---|---|---|
| 1 Historical fit (average / lowest KPI) | 77.0 / 55.1 PASS | 77.0 / 55.3 PASS | **82.4 / 62.1 PASS** | +5.4 / +6.8 (D022 both sides as baseline; D023 wheel) |
| 1 at neutral pace (unscored) | 54.2 / 0, would fail | 54.2 / 0, would fail | 60.4 / 0, would fail | +6.2; still fails |
| 2 Holdout | judge only | judge only | judge only | - |
| 3 Causal plausibility | 100 | 99.7 (B arm 5.50 < 6.40) | 99.7 (B arm 7.10 < 8.32) | 0; same failure |
| 4 Visuals | 0 (refused) | 13.3 (photo 1.90, tour 2.14, fool 0 %) | **12.4** (photo 1.78, tour 2.17, fool 0 %) | **-0.9 regression** |
| 5 Interaction | 100, not excellent | 100, not excellent | 100, not excellent | 0; long frames 16 -> 1, but now "supply effect only" withholds excellent |
| 6 Performance | 33.3 | 33.3 (2 of 6) | **50.0 (3 of 6)** | +16.7: 1 % low now met |
| 7 Sourcing | 100 | 100 | 100 | 0; layout unattributed 694 -> 0 |
| **Overall (builders)** | **68.4** | **70.5** | **74.1** | **+3.6** |

**Regressions, stated as prominently as the gains:**
- **Check 4 fell 13.3 -> 12.4.** Photo rubric 1.90 -> 1.78. Like for like on the four photos scored in both rounds: R001 2.25 -> 1.75, R108 2.08 -> 1.75, R003 1.75 -> 1.75, R004 1.83 -> 2.08; mean 1.98 -> 1.83. The R001 and R108 losses are the men (N4). The three added cameras (R110 to R112) also score low. Scale drift between critic instances is about 0.1 to 0.2 (round 06 N4), so R001 and R108 at -0.33 and -0.5 are beyond it.
- **People stays the lowest criterion:** 1.39 over 18 images (round 06: 1.40). Props fell 2.07 -> 1.81 (the added bench views are sparse).
- **WebGL2 medium 1 % low 50.40 -> 42.80 fps** (two hitches, 27.7 and 33.1 ms). WebGPU high at 1000x 40.49 -> 43.86 (better).
- **High-tier scene cost rose:** draw calls 280 -> 432 (+54 %), camera-pass triangles 716k -> 1.00 M (+40 %). The frame rate improved anyway (N6), so the cost is affordable on this M2 now. It leaves less headroom for the phone.
- **C4c (line speed)** no longer moves throughput, interval or labour within 2 simulated minutes (round 06 it did); it moves WIP and lead time. It still passes.
- The State B causal-arm failure persists for a third round. The paired test (p 0.0002) says relief of s10 does raise output, by 7 units, 0.6 %.

### N2. Check 1 and D023 (item 3 of the brief)

**Scored:** 82.4 / 62.1, PASS. **At neutral pace:** 60.4, lowest 0.0, would FAIL. magneto_B at pace 1.0 misses by 37.8 % (units), 60.8 % (labour) and 60.7 % (interval).

**I verified the reading of the drawing.** I viewed the local tiles of S311 (T-701-C, record print of 20 Jan 1927) at full resolution. The section view prints "14.640 / 14.655 dia. rough turn" and "14.625 / 14.635 dia. finish". The circle view has a callout for 16 holes. The table value of 14.63 in is the finish diameter as printed. The "16 in" misreading explanation is plausible but not provable.

**What D023 did to each KPI, from the scorer's own numbers:**

| | Before D023 (16 in wheel) | After (14.63 in) | Target | Effect on the score |
|---|---|---|---|---|
| Chain ceiling (8-h shift) | 1173.3 | 1270.0 | - | +8.2 % |
| B_early (18 men) units | 1172.1 (0.2 % off) | 1261.5 (7.4 % off) | 1175 | moved **away** from the target, still inside +-10 % (100) |
| B (14 men) units | 1106.0 (D022 both sides) | 1107.7 | 1335 | nil (limited by work at s10, chain stopped 12.8 %) |
| Check 1 | 82.2 | 82.4 | | +0.2 |

**Verdict.** D023 is a correction of a misreading, and the evidence supports it. Its measured effect does not look like tuning. It moved the one KPI it could move (B_early, the chain-capped line) away from its target. It did not move the 14-man figure it was suspected of helping. The decision declared the direction of bias before the run, which is good practice.

**Is the neutral-pace miss reported honestly?** Yes, in the scorer: the line is printed every round and says "would FAIL". Two caveats go beyond what the round file says:
- **(a) The CAL-04 fit is stale.** CAL-04 was fitted (`a358ce2`, 9 Dec) on the one-sided State B table with the 16 in wheel. Since then the inputs changed three times: D022 made both sides the baseline (work content 407.8 -> 380.1 s), D023 changed the wheel, and D025/D026 changed rules and capacities. The values are still labelled `fitted` (CAL-04) and the header says "calibrated on slice 1". They are no longer a fit of this model. This is not leakage; leaving them unrefitted avoids a fresh fit towards the targets. But the label claims more than is true. Either re-run the calibration on the current inputs and report the result whatever it is, or label the values "fit of a superseded model (CAL-04, pre-D022)".
- **(b) The structural miss stands as D019 (b) says.** For the 1335 target, the 14 men are paid 302 s of labour per unit (14 x 480 min / 1335). The tabled work content is 380.1 s at pace 1. The model can only approach the target by working faster than its own MTM times, and the single pace factor cannot do that for State B without making State A 25 % too fast (A at pace 0.75 makes 1487 against 1188; at pace 1.0 A scores 100 on all three KPIs). **State A and State B want different paces.** One shared factor sitting on its lower bound is the visible symptom. This is the main risk for the holdout: the chassis lines will inherit a pace fitted to a compromise.

**Is anything in `sim/params/` tuned towards an output?** I found no evidence of it:
- **Leakage.** The scorer's scan has 0 hits in 324 files. My own grep of the 12 target values and the chassis headline phrases (93 min, 1,212, 12.5 h, 12 h 28) over `sim/`, `ui/src/`, `world/src/`, `world/layout/`, `world/cameras/`, `world/tools/` and `assets/` found one numeric match, `1335.7` in `world/cameras/registration/R001.solution.json` line 1521. That is a pixel coordinate of a camera solve, not a target.
- **Change history.** Every change to `sim/params/` since round 06 (`git log`) is a dated rule or evidence change with a D-entry: D019, D022, D023, the D025 rules, D026. Each records "no effect" or the effect as measured.
- **Watch point (not a finding).** The one-sided sensitivity now matches B_early better (2.6 % off) than the both-sides baseline (7.4 %). The baseline was not switched back, which is the right call.

**Spot check of ten parameters against `docs/sources.md`:**

| # | Parameter | Value / kind | Source id resolves | Check |
|---|---|---|---|---|
| 1 | `magneto.A.flywheel.diameter` | 14.63 in, sourced S311, medium | yes | **Verified on the drawing** (finish 14.625 to 14.635). Small inconsistency: the ledger says "high for the printed dimension, medium as the 1913 value"; the table says medium. Consistent in effect |
| 2 | `magneto.B.work.pitch` | 16.63 in, estimate, S311, low | yes | The source id covers the diameter only. The +2 in lug allowance has no source and its reasoning is one clause in the notes. Guardrail 2 asks for the reasoning of each estimate. It is there, but thin, for "the single most consequential State B input" (its own notes) |
| 3 | `magneto.B.conveyor.speed` | 44 in/min, sourced S001 p.114 / p.140, high | yes | Quote matches S001's speed-trial passage as I know it |
| 4 | `magneto.B.conveyor.speed_trial1` | 60 in/min, sourced S001 | yes | Quote "5 feet per minute, which was much too fast" consistent |
| 5 | `magneto.B_early.conveyor.speed` | 44 in/min, **estimate**, S001, low | yes | Correctly marked estimate (S001 does not say which crew ran which speed); the speed60 sensitivity is reported |
| 6 | `magneto.B.station.zone_pitch` | 47 in, derived, S001, low | yes | Arithmetic re-checked in round 06 ((720 - 72 - 36) / 13 = 47.08) |
| 7 | `magneto.A.station.spacing` | 21.2 in, estimate, S107, low | yes | 1.4 x min pitch 15.13 = 21.18. The rule from D015 is applied as stated |
| 8 | `magneto.both.stock.magnet_tray.station_capacity` | 100, estimate, S143 (analogy), low | yes | Analogy only (lots of 50 for chassis assemblers); non-binding in the base case |
| 9 | `chassis.B.chain.speed` | 72 in/min, sourced S001 p.142, high | yes | Quote present; chassis is slice 2 and not scored by builders |
| 10 | `chassis.B.line_spacing.1_2` | 152 in, sourced S106 p.672, medium | yes | Quote "12'8"" = 152 in, correct conversion |

No unsourced parameter found. Estimate share used by scenarios is unchanged at 72.2 %.

### N3. Check 3

- Every subtest is 100 except magneto_B bottleneck at 93.3, the same failure for the third round. Relieving s10 gains 7.10 units against a noise threshold of 8.32. The paired test gives t 5.56, p 0.0002: a real gain, but 0.6 % of output.
- **Reading:** on the State B line no single station limits; the line loses about 12.8 % of chain time to 721 line stops per shift, spread over many stations. The bottleneck marker in the UI and heatmap therefore names a station whose relief barely matters. A visitor doing the checklist's what-if ("the bottleneck moves") on State B learns the wrong lesson. Round 06 N9.2 recommended making the arm its own subtest. That has not been done, so the check passes with a failing arm.
- Little's law, conservation, monotonicity and determinism are 100. Browser parity is identical in Chrome and WebKit (WebKit still the cached 2359 build).

### N4. Check 4: the men (item 1 of the brief)

Scores: photo rubric 1.78 (eight photos), tour 2.17, fool rate 0 % (0 of 8, confidences 0.85 to 0.99), score 12.4. People: 1 to 2 in every one of the 18 images, mean 1.39.

**Close views** (R001, R108 photo1914; W01, W04, W05 tour; crops in `renders/round-07/critic/`):
- **The pale State A shirts print as bare skin in photo1914.** In R001 and R108 three or four near men look shirtless with braces over naked backs (`R001_near_men_crop.png`). The shirts have no folds, seams, collars or cuffs. Their near-white albedo under the flash clips to a smooth flesh-like tone. In the blind test this was the single most decisive giveaway (P03 at 0.99).
- **The cap peak** reads as a separate thick dark slab or dome across the brow: W05 left and centre, W01 near man, R001 near man (an oversized kepi-like crown).
- **Faces** are smooth, doll-like, with painted eyes and black-stroke brows and moustaches (W05 centre, W04 second man).
- **W04 near man (`W04_near.jpg`, new this round):** his head is tilted about 70 degrees onto his shoulder and rests on his own hand. The carried flywheel passes through his forearm and torso. This reads as a broken neck, in an approved tour waypoint at about 2 m from the camera. It is the D021 item 4 carry, drawn wrong.
- Hands hold nothing (W01 centre man's hand hangs in the air behind him). Neighbours' bodies intersect (W01, W02).

**Middle distance** (W02, W03, W07, R003, R004):
- **The far LOD shows at only about 5 m.** In W03 (`W03_left.jpg`) the faceted far bodies have claw hands, merged heads (left pair) and a face that is a flat slab. The brace-and-bit tools hang below the hands.
- In W02 a row of a dozen men lean at the same angle with the same gait. Bodies interpenetrate, and arms rest on the next man's back.
- **Hand over face is still visible:** R003 far-side background men (`R003_far_men_crop.png`), at least two with a pale hand or slab across the face, and one with the elbow up. W03 left also shows several. D035 item 1 is open, as it said.

**Far** (R110 to R112, W06, W08 to W10): silhouettes are acceptable. Stances are wide and splayed (W10, W07 background). Men are spaced evenly where every plate shows them packed shoulder to shoulder.

**What a historian would object to first:** the State A crew in pale shirt-sleeves, nearly all in identical flat caps. R001 and R108 show dark jackets, waistcoats, a knit cap, a striped shirt and a bowler, in a cold shop (D034 item 6, D035 item 3). Outfit weights are global (`assets/char/char.worker.variants.json`: `jacket` 0.26). They are not per state or season. Second: the empty or black troughs, where the plates' heaped parts are the brightest foreground feature.

**What a first-time viewer would object to first:** the faces and the "shirtless" men in the 1914 photo mode. In colour, the stylised game-character look: thick caps, doll faces, rubbery poses and the W04 neck.

**Can more passes of the same kind reach the bar? My judgement: no.**
- Passes 7 to 11 each removed one artefact: collar over the jaw, cap over the eyes, the brace man's hand, waistcoat penetration. Each time the next one became visible. People stayed at 1.40 -> 1.39 across rounds 06 and 07.
- The causes are structural:
  - layered garment meshes with no cloth simulation (penetration 72.1 per frame against a budget of 32, mostly hidden layers);
  - garments with no fold or wrinkle detail at a scale the camera resolves;
  - a parametric head with painted features;
  - caps built from primitives;
  - tool grips solved per clip by hand;
  - a far LOD that is a different, faceted body, shown too close.
- None of these converges by tuning.

**What should change.** I recommend changing approach for the near men and putting first what the matched views actually test:
1. **At plate size (pairs 160 to 800 px) people are judged as silhouettes, tone and density, not faces.** Per-state outfit weights from the plates come first: dark jackets and waistcoats dominant in State A; aprons and caps in State B. Then pack the men as the plates show. These are data changes and close most of the people gap in the blind test.
2. **Near men need single-layer outer garments with baked cloth folds:** one simulated, sculpted or scanned mesh per outfit, with fabric normal and occlusion maps. Do not keep stacking shirt, waistcoat, jacket and apron with hidden-layer culling.
3. **Use CC0 photoscanned or high-quality sculpted heads with real hair and skin maps, and cap meshes modelled as one piece with the head pose.** The owner approved the MakeHuman CC0 assets (D020). Their quality ceiling is the problem, not the licence.
4. **Push the far LOD switch beyond about 15 m** and audit carry and hold poses with a hand-to-target test on the carried part, not only on tools (W04).

If the budget does not allow (2) and (3), say so in `docs/decisions.md`. The near-camera bar of checklist 4 is then not reachable in this architecture, and the tour waypoints should avoid sub-3 m men.

### N5. Check 4: light (item 2 of the brief)

Independent measurement: `scorer/ui/tone_stats.ts` on my round-07 renders against the plate crops (`renders/round-07/critic/tone_stats_round07.json`). Values are median printed luma.

| View | Plate top / near field | Render top / near field | Plate frame median | Render frame median | Render / plate (frame) |
|---|---|---|---|---|---|
| R001 | 5.23 | 2.69 | 0.200 | 0.090 | 0.45 |
| R002 | 1.04 | 0.87 | 0.118 | 0.145 | 1.23 |
| R003 | 1.22 | 0.77 | 0.078 | 0.129 | 1.65 |
| R004 | 1.00 | 1.01 | 0.137 | 0.142 | 1.04 |
| R108 | 1.01 | 0.95 | 0.180 | 0.148 | 0.82 |
| R110 | 0.61 | 0.91 | 0.125 | 0.134 | 1.07 |
| R111 | 1.15 | 1.70 | 0.045 | 0.169 | **3.76** |
| R112 | 0.84 | 2.30 | 0.074 | 0.236 | **3.19** |

- My relative figures agree in direction with the builders' zone table (R001 roof too dark; R003 too dark relative to its near field; R110, R111 and R112 overhead too bright).
- The table hides the larger fault, absolute print density. R111 and R112 are 3.2 to 3.8 times brighter than their plates over the whole frame, and R003 1.65 times. The exposure is keyed to one near-field reference for every plate. The plates' own near fields range from 0.041 to 0.186.
- This is why the "relative to near field" table can look near on R004 and R108 while the eye sees a bright, clean hall against a murky plate in five of the eight pairs.
- `check:photo` tests runtime against Blender, so it cannot see any of this. I did not re-run it.

**Ranking, best match first, with the first thing wrong:**
1. **R004 (2.08):** the overhead is bright and clean with domed lamps where the plate is a dark tangle; the crowd is spread along a long empty aisle where the plate packs it centre-left.
2. **R002 (1.92):** the composition does not correspond. A large solid drive box and a long clean plank floor face a murky pipe-leg stand and crowd.
3. **R001 (1.75):** the upper third is dark where the plate is milky (2.7 against 5.2). First thing wrong to the eye: the men (N4) and the black troughs.
4. **R108 (1.75):** men too small and too far right, the far end fades to white, dark boxes stand in the aisle. The roof glazing at upper left is now right.
5. **R003 (1.75):** 1.65 times too bright overall, wide gaps between men, mannequin far row.
6. **R110 (1.75):** the camera reads too far (D033). The bench is sparse where the plate is packed with rods and pistons.
7. **R111 (1.67):** a bright, open, deep hall against a near-black plate (3.8 times).
8. **R112 (1.58):** the same at 3.2 times, plus a sparse bench and a floating pale hand.

**Do the matched views look like the plates?** No, none of them yet. R004 and R002 are closest in overall tone. **R111 and R112 should not be lit by a global rule at all until their far hall contents exist**, because brightness there stands in for missing clutter.

### N6. Check 6 (item 5 of the brief)

**Trust.** The run was idle by the rule: peak competing load 3.12 cores, mean 1.92, 33 samples. Before and during my session `corespotlightd` used about 1 core, and `mediaanalysisd` about 1 core before the run. Whole-GPU utilisation was 80 to 89 %, own rendering included. I treat the figures as **trusted by the rule, with the caveat that indexing was active**. The machine was quieter than in your run (2.3 cores mean).

| Budget | R06 | R07 | Met |
|---|---|---|---|
| Desktop median >= 60 fps | 58.14 | 59.88 (median frame 16.70 ms) | **NO (see below)** |
| Desktop 1 % low >= 45 fps | 42.98 | **51.02** (p99 54.05) | **yes** |
| First view <= 8 s at 50 Mbit/s | 0.58 s | 0.57 s (1.88 MB before the view) | yes |
| Streamed progressively | yes | yes (37.4 MB after the view) | yes |
| Phone loads / >= 30 fps | not measured | not measured (one record, build `df1c81c`, stale: 221 inputs changed) | no |

Your untrusted figures against mine:
- **WebGPU:** yours were a median of 59.9 on all tiers with 1 % lows of 52.9 to 54.6. Mine are high 51.02, medium 51.12, low 52.87. Mine are lower on high.
- **WebGL2 medium:** yours was a 1 % low of 10.5 with a 768 ms frame. Mine is 42.80 with a 33.1 ms worst frame. **Your 768 ms frame did not reproduce on the quiet machine.** It was most likely the load you had.

**Does the median fail unfairly?** The median is 59.88 fps. The rule counts it as the 60 Hz cap only if at most 1 % of frames are faster than 0.9 x the period; here it is 1.58 % (19 of 1201). That 1 % limit is a heuristic.
- In this run the low tier, which has the most headroom, has the most such frames (28, 2.3 %). WebGPU medium has 15.
- Headless Chrome paces requestAnimationFrame at 60 Hz, so these fast frames are timer jitter, not uncapped rendering.
- **My judgement: the median budget fails on a technicality of the cap test, not on frame cost.**
- I do not propose changing it myself. The chief architect should check the 1 % limit against a run that is known to be capped (for example a trivial page under the same harness) and record the result.

**Load and lossless lightmaps.**
- Lightmaps total 12.57 MB at full resolution: instance 8.91, background 2.26, shell 1.13, floor 0.27 MB, plus low-resolution copies of about 0.96 MB.
- The full download is 39.3 MB (bundle 43.5 MB). The throttled load completes in 6.82 s at 50 Mbit/s against a minimum wire time of 6.29 s.
- The lossless step added about 6.65 MB, about 1.06 s of wire time at 50 Mbit/s, all after the first view (0.57 s).
- **Against the checklist's budget (first view <= 8 s, progressive) the cost is acceptable on desktop.**
- **On the phone it is not:**
  - The low tier transfers the same 39.32 MB as the high tier (`loadByTier`: identical `transferredBytesAtComplete`). The phone downloads the full lossless atlases it cannot use at its resolution.
  - At a typical 20 Mbit/s cellular link that is about 16 s to complete.
  - The low tier should stop at the `.low.webp` lightmaps and the far character bodies.

**Scene cost.** High tier: 432 draw calls and 1.00 M triangles (round 06: 280 and 716k), yet the 1 % low improved by 8 fps. Headroom on this M2 is real but thin: the medium tier is no faster (51.12).

### N7. Check 5 and the warm start (item 4 of the brief)

- 13 of 13 capabilities pass, including six warm-start checks.
- **Page health:** 0 console and page errors; 1 frame over 100 ms (112.7 ms) of 3081, against 16 in round 06. The warm phase alone: 0 long frames, worst 74.2 ms over 261 frames.
- **"Excellent" is withheld** this round for a new reason: C4d and C4e are "supply effect only", with no throughput, WIP, lead-time, interval or labour row moving beyond seed noise. That is the scorer v0.5 rule from round 06 N9.5 working as intended.

**My own warm-open probe** (`renders/round-07/critic/`, default URL, 1600x900, unthrottled local server, frame log from navigation):
1. **The open is paused.** Sim time stays at 8:00:00 (28,800,000 ms) from 1.5 s to 25 s after load in both states. The play button shows "play". D021 says "the viewer opens on a running line"; what the visitor gets is a frozen frame of a running line until they press Space. I do not know if this is intended, and no check asserts either way.
2. **"measuring… 1:00" in the whole long column (10 cells) for as long as the visitor does not press play.** Together with item 1, a first-time visitor sees a KPI panel half full of "measuring…" that never resolves.
3. **Pop-in at open.**
   - At 0.5 s the hall is black with green and blue floor discs and black silhouettes.
   - At 1.5 s and 3 s the men are capsule placeholders (pills with ball heads) under a "Loading detail…" notice, and the far windows are blown to white.
   - Full men appear between 3 and 25 s; I did not sample in between.
   - On the throttled 50 Mbit link the load completes at 6.8 s.
4. **Frame health in my probe:** no frame over 100 ms in either state; worst 50.1 ms; one frame over 50 ms (State B) in the first second. No hitch to report beyond the pop-in.
5. **Green and blue discs on the floor under every line man**, with labels and heatmap off. They are worker-state markers, visible in the default view and in the 25 s screenshot. They work against the lifelike goal; put them behind the labels toggle.
6. **The dropped what-if notice:** `check:ui` asserts it ("what-if changes made before the new origin are dropped with a notice") and it passes. I did not exercise it myself.

**Is page health "excellent" in the checklist's sense in the warm phase?** On frames and errors, yes: 0 long frames, 0 errors. On the experience the checklist describes ("watch production happen"), the warm open falls short in three ways: paused, "measuring…" stays up, capsule pop-in. None of these is a frame-time defect, so the scorer cannot see them.

### N8. Things the scorer passes that it should not, or fails unfairly (item 6 of the brief)

1. **(Passes, should not: high) Check 1 rests on a fit of a superseded model** (N2a). The scorer prints "calibrated on slice 1 (allowed)" for CAL-04 values fitted before D022 and D023. Record the input hash of the calibration run in the fit entry, and flag "stale fit" when the tables it was fitted on have changed.
2. **(Passes, should not: medium) The check-3 causal arm** fails for the third round, yet the check passes at 99.7 (round 06 N9.2, still open).
3. **(Passes, should not: medium) Check 4 relative zones and `check:photo` cannot see absolute print density** (N5). A plate-against-render frame-median ratio (tone_stats already computes it) would show R111 and R112 at 3 to 4 times. Report it per view in the round file.
4. **(Passes, should not: medium) Check 5 cannot see the paused warm open or the never-resolving "measuring…"** (N7). Add assertions: on default open, after 5 s of wall time, sim time advances (or the decision that the open is paused is recorded), and no "measuring…" cell is visible after 2 simulated minutes of play.
5. **(Fails, arguably unfair: medium) The desktop median cap test** (N6): 59.88 fps with a median frame of 16.70 ms fails on 1.58 % fast frames against a 1 % limit that I believe is not calibrated. Check it as above; do not just raise it.
6. **(Fails, correct) Phone:** the only record is from build `df1c81c` and is stale. A new owner run on the current build is needed. The record path works.
7. **(Information) Check 4 now counts R110 to R112, whose subject is unsimulated background benches.** They pull the photo rubric down (1.67 to 1.75), and in my view rightly: they are views of the slice.
8. **(Process) One critic per round.** My R001 and R108 people scores (1) are harsher than round 06's (2 and 1.5). I give the reason (pale shirts printing as skin), but the scale is one judge's.

### N9. Top ten findings, ranked by harm to the goal

1. **The men are the dominant visual failure and the present pipeline is not converging** (N4): people 1.39 over 18 images across rounds 06 and 07; pale shirts read as bare skin in photo1914; W04 broken-neck carry; far LOD at 5 m; hands over faces persist.
2. **The State A crew is dressed against the evidence:** pale shirt-sleeves where R001 and R108 show dark jackets, waistcoats, a knit cap and a bowler. Outfit weights are not per state. Historian-visible and cheap to fix.
3. **Matched views are 1.65 to 3.8 times too bright in absolute terms in R003, R111 and R112** (N5). The relative zone table and `check:photo` hide it.
4. **Check 1 sits on a stale, bound-hitting fit; State A and State B need different paces** (N2). It passes only through the fitted pace (60.4 at neutral, would fail). This is the main risk for the holdout.
5. **The warm open is paused, with a "measuring…" column that never resolves and capsule pop-in for about 3 to 6 s** (N7). The visitor's first impression is not "watch production happen".
6. **The State B "bottleneck" shown to the visitor does not limit the line** (N3). The what-if lesson on State B is wrong; the check still passes.
7. **Clutter and density:** troughs print black or empty in R001 and R108, benches are sparse in R110 to R112, and every plate is packed where the model is spaced. These are giveaways in all eight blind pairs.
8. **The phone tier downloads the full lossless 39.3 MB** (N6); no counted phone record exists for this build.
9. **The desktop median budget fails on a cap-test heuristic** (N6) while the frame cost would meet it; the budget picture is better than check 6's 50 suggests.
10. **High-tier cost is up 54 % in draw calls and 40 % in triangles** since round 06, and WebGL2 medium 1 % low fell 50.4 -> 42.8. Headroom for further detail (dense clutter, better men) is thin.

### N10. Blind test against the key (read only through the scorer's table)

| Pair | Photo | My pick | Real | Confidence | Fooled |
|---|---|---|---|---|---|
| P01 | R110 | left | left | 0.97 | no |
| P02 | R108 | left | left | 0.95 | no |
| P03 | R001 | left | left | 0.99 | no |
| P04 | R112 | left | left | 0.95 | no |
| P05 | R002 | right | right | 0.88 | no |
| P06 | R004 | right | right | 0.85 | no |
| P07 | R003 | left | left | 0.93 | no |
| P08 | R111 | right | right | 0.95 | no |

- **8 of 8 correct; fool rate 0 %.**
- What gave the renders away, in this order:
  - empty, clean, evenly lit floors and aisles (all eight);
  - regular lamp rows and glazing (P06, P08);
  - men spaced apart where the plates pack them (P01, P04, P07);
  - shirts reading as bare skin (P03, P07).
- The two least certain pairs were R004 (0.85) and R002 (0.88). They are the two whose overall tone is closest to the plate, which supports N5.

### N11. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1; 60.4 at neutral pace would fail; CAL-04 on bounds and stale |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B arm below noise for the third round |
| 4 | **FAIL** | 12.4; photo 1.78, tour 2.17, fool 0 %, 8 of 20 photos |
| 5 | **PASS** | 13 of 13; not excellent (supply effect only; 1 long frame) |
| 6 | **FAIL** | median on the cap test, phone stale; 1 % low now met |
| 7 | **PASS** | 704 of 704, leakage clean, layout attribution complete |

**Slice 1 does not pass its gate** (checks 4 and 6).

### N12. Highest-value fixes per role (ranked)

**Crowd builder**
1. Per-state, per-season outfit weights from the plates (State A dark jackets, waistcoats, knit cap, bowler; State B aprons). Make the shirts mid-grey or patterned, not near-white. Data only.
2. Fix the carry pose (W04 near man): hand-to-target and head orientation for carried parts. Remove the `fasten.brace.screw.h35` and h27 hand-over-face (R003, W03).
3. Far LOD switch beyond about 15 m. Then decide on the change of approach in N4 (single-layer outer garments with baked folds; scanned or sculpted heads; one-piece caps).

**Lighting and materials**
1. Per-plate exposure or print density for the matched views. R111, R112 and R003 are 1.65 to 3.8 times too bright overall. Key on each plate's own near field, or record why not.
2. R001 upper third (2.7 against 5.2), as already open in D036.
3. Shirt albedo under the flash: the pale garments clip to a skin-like tone in photo1914.

**Environment builder**
1. Density: troughs heaped (R001, R108), benches packed (R110 to R112), aisles cluttered. The plates are never empty.
2. Remove or source the square dark boxes in the State A aisle (R108, W01; flagged in round 06).
3. W03 still has the column as its subject (round 06).

**Machinery and props**
1. Trough contents that print as heaped bright metal in photo1914.
2. Piston and rod bench loads for R110 to R112.

**Frontend / performance**
1. Warm open: run (or record the decision to pause), and hide or explain "measuring…" while paused. Shorten the capsule phase or show it behind the loading overlay.
2. Low tier: stop at the `.low` lightmaps and far bodies (39.3 MB is too much for a phone). Then ask the owner for a phone run on this build.
3. Worker-state discs behind the labels toggle. WebGL2 medium hitches (27.7 and 33.1 ms).

**Sim engineer / scorer owner**
1. Stale-fit flag for CAL-04, then a fresh calibration on the current inputs, reported whatever it gives. State the A/B pace conflict in a D-entry.
2. Causal arm as its own subtest (round 06 N9.2). Warm-open assertions (N8.4). A frame-median plate-against-render line in check 4.
3. Check the desktop cap test's 1 % limit against a known-capped run.

**Historian**
1. Clothing by state and season from R001, R108, R002 to R004 (counts per garment type); that is the input for crowd item 1.
2. Evidence for the +2 in lug allowance (the single most consequential State B input), or an explicit range sensitivity for it.

**Chief architect**
1. Rule on the crowd approach (N4): continue hand-built passes or change pipeline. My recommendation is to change for the near men, and to do the data fixes first.
2. Rule on whether the open is paused, and on the cap-test limit.

### N13. What I did not finish or could not verify

- **Not measured or verified:**
  - I did not run `check:photo` or `check:perf` standalone, and made no Blender run.
  - I did not measure penetration (72.1 per frame is the builder's figure).
  - I did not exercise the dropped what-if notice myself (`check:ui` asserts it).
  - I did not sample the warm open between 3 s and 25 s, nor under throttling.
- **Not separable:**
  - The machine had Spotlight indexing at about 1 core during parts of my session. Check 6 called the run idle, and GPU contention from indexing cannot be excluded (the GPU line is information only).
  - My R001 and R108 people scores are harsher than round 06's. The reason is visible in the crops, but inter-rater drift cannot be excluded.
- **Not checked against page images:** the S001 quotes in my spot check (items 3, 4, 9, 10) were compared with the passages as I know them, not with the page images.
- **Blindness:** before the picks I had seen numeric tone medians of plates and renders (disclosed in the picks file). I judge their effect on the picks as small, because the numbers carry no left/right information.
