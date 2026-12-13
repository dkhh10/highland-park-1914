# QA round 11: scorer output

- Commit: `0cef8be70f5ac4616ebd6cb2cb8eb66ff3afa782` (working tree had uncommitted changes)
- Date: 2026-12-13T21:08:31.062Z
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
| 4 | Lifelike visuals | 13.7 | FAIL | photo rubric 1.85 (8 photos), tour rubric 2.28 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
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

photo rubric 1.85 (8 photos), tour rubric 2.28 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.85 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.28 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 11; before picking had opened only renders/round-11/blind/P01..P08.png (no round-11 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the key); no tone statistics run before the picks; had read round-10.md (with its picks and per-view notes), status.md last two blocks and D063, D080-D089 describing the renders in words and figures; picks recorded in docs/qa/round-11.picks.md and committed (0cef8be) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. P08 leaned on round 10's words for the R002 pair. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-11/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-11/R002_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |
| R003 | renders/round-11/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 2 | 1.5 | 3 | 1.83 |
| R004 | renders/round-11/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-11/R108_A_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1 | 2 | 2.5 | 1.75 |
| R110 | renders/round-11/R110_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |
| R111 | renders/round-11/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1 | 1 | 1.5 | 3 | 1.58 |
| R112 | renders/round-11/R112_B_t1800_photo1914.png | 2 | 1.5 | 1 | 1 | 2 | 3 | 1.75 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-11/tour/W01_A_t1800_colour.png | 3840 | 2.33 |
| W02 | renders/round-11/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-11/tour/W03_A_t1800_colour.png | 3840 | 2.17 |
| W04 | renders/round-11/tour/W04_A_t1800_colour.png | 3840 | 2.25 |
| W05 | renders/round-11/tour/W05_A_t1800_colour.png | 3840 | 2.33 |
| W06 | renders/round-11/tour/W06_B_t1800_colour.png | 3840 | 2.42 |
| W07 | renders/round-11/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-11/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-11/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-11/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 35fcbc5ffb: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 11; before picking had opened only renders/round-11/blind/P01..P08.png (no round-11 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the key); no tone statistics run before the picks; had read round-10.md (with its picks and per-view notes), status.md last two blocks and D063, D080-D089 describing the renders in words and figures; picks recorded in docs/qa/round-11.picks.md and committed (0cef8be) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. P08 leaned on round 10's words for the R002 pair., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R004 | left | 0.93 | left | no |
| P02 | R003 | left | 0.95 | left | no |
| P03 | R112 | right | 0.97 | right | no |
| P04 | R110 | right | 0.95 | right | no |
| P05 | R001 | left | 0.99 | left | no |
| P06 | R108 | left | 0.99 | left | no |
| P07 | R111 | left | 0.95 | left | no |
| P08 | R002 | right | 0.8 | right | no |

Not met:

- photo rubric >= 3.5: 1.85
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.28
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `8ece54bc-a51d-4b8e-9e38-3387bb914bbc` in this invocation (commit 0cef8be70f, 141 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 53 ms after the first view (first view 651 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 0.954 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.2 s (wall): proxies max 0, held max 14 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.638; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 146; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"station","id":"magneto.B.s05"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 91.9 % / 61.8 %; operations completed 26 / 27; real click on a man selects a worker: w3; worker inspector |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29237500: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29162200: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29237500: report window 28800000-29237500, units 17 (headless seed 1: 17 since the origin, 1083 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58381" ms left after the play check; resolve |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 4 of 3137, max frame 150.00 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

4 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `25aa2bb1-b22a-4585-9d8c-088a15903e06`, idle: peak competing load 1.46 cores, mean 0.50 (threshold 4 cores in any 5 s interval, 32 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 45568078 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 99 %, mean 87.4 % over 32 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: ghostty (up to 0.10 cores, 32 interval(s)), runningboardd (up to 0.08 cores, 32 interval(s)), Brave Browser (up to 0.07 cores, 10 interval(s)), WindowServer (up to 0.07 cores, 32 interval(s)), Brave Browser He (up to 0.05 cores, 3 interval(s)), loginwindow (up to 0.04 cores, 3 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1199 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 55.05 fps | mean of the slowest 1 % of 1199 frames; 99th-percentile figure 59.52 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.65 s | max(ready 449, first frame 496, world built 650) ms; 2664492 bytes before the view, minimum wire time 426 ms |
| total download streamed progressively | yes | 37926564 bytes after the first view | 2664492 bytes before the first view, 40591056 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 523 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 523 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 523 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1199 | 59.88 | 55.05 | 59.52 | 33.20 | 515 | 1150712 |
| webgpu medium | 60x | 1198 | 59.88 | 51.13 | 59.52 | 33.40 | 494 | 1023393 |
| webgpu low | 60x | 1199 | 59.88 | 55.02 | 59.52 | 33.30 | 193 | 576409 |
| webgl2 medium | 60x | 1185 | 59.88 | 28.80 | 30.03 | 49.90 | 491 | 1016211 |
| webgpu high | 1000x | 600 | 59.88 | 59.52 | 59.52 | 16.80 | 516 | 1142614 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1199 | 1 | 33.2 / 33.2 / 33.2 | n/a | n/a | 0 | 0 | 543 |
| webgpu medium | 60x | 1198 | 2 | 33.3 / 33.3 / 33.4 | 21 / 21 / 21 | 367 / 367 / 367 | 0 | 0 | 45, 66 |
| webgpu low | 60x | 1199 | 1 | 33.3 / 33.3 / 33.3 | n/a | n/a | 0 | 0 | 49 |
| webgl2 medium | 60x | 1185 | 15 | 33.3 / 33.3 / 49.9 | 3 / 37 / 241 | 83 / 633 / 4033 | 0 | 0 | 93, 152, 257, 260, 272, 292, 300, 307, 313, 320, 374, 494, ... |
| webgpu high | 1000x | 600 | 0 | n/a | n/a | n/a | 0 | 0 |  |

## Check 7: sourcing

Items passing: 705 of 705 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 479 of 479 name a source id that resolves in docs/sources.md (121 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S144, S147, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S338, S343, S346: names two or more).
- All tables: 373 entries (sourced 141, gap 72, derived 9, estimate 148, fitted 3); estimate share 49.2 % of valued entries, derived 3.0 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6241 numbers in world/layout/*.json: sourced 771 (12.4 %), estimate 5470 (87.6 %; 1572 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 87.6 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 375 files; 0 allowlisted hits)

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
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 7 | 0 | 7 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 409 | 211 | 198 (0) | 0 (0) | 51.6 % | 48.4 % | 0.0 % | 48.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 429 | 374 | 55 (0) | 0 (0) | 87.2 % | 12.8 % | 0.0 % | 12.8 % |
| **all** | 6241 | 771 | 5470 (1572) | 0 (0) | 12.4 % | 87.6 % | 0.0 % | 87.6 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.85
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.28
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 523 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 523 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted


---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-13. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/` or any holdout file, and I did not open the July 1914 magneto photographs. No web request, no Blender. All renders are of `35fcbc5` ("Status: after bake 18 and crowd r16"), the head of `main`; all 18 scored sidecars record that commit with `treeClean: true`. The scorer header names `0cef8be`, my commit of the picks file on `qa-round-11` (docs only, nothing it builds). "Working tree had uncommitted changes" is my untracked round files and the `node_modules` symlink; no tracked file was modified.

Method, as in round 10:
1. `npm run check:perf -- --round 11` standalone on a quiet machine before anything else (trusted, peak competing load 0.68 cores), then `npm run check:ui -- --round 11 --skip-build` (13 of 13). Kept as `docs/qa/round-11.perf.standalone.raw.json` and `docs/qa/round-11.ui.standalone.json`; the scorer overwrote `round-11.perf.raw.json` and `round-11.ui.json` with its own runs.
2. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu) and the ten tour waypoints (colour, 3840 px) with `npm run render`, without opening any image.
3. `npm run blind:pairs -- --round 11 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-11/blind/P01..P08.png`, wrote and committed `docs/qa/round-11.picks.md` (0cef8be) before opening anything else.
4. Scored the matched views on sheets of plate crop | round-10 render | round-11 render (scratchpad, not in the repo; plates are reference only). The round-10 tour PNGs are no longer on disk (gitignored, local only), so the tour is scored against round 10's written notes and its committed crops in `renders/round-10/critic/`, not image against image. This is weaker than round 10's comparison and I hold tour scores where I could not see a named change.
5. Critic-only renders (not scored): colour R001, R004, R108 at the matched cameras; two close poses at about 0.5 to 0.7 m from a face (`renders/round-11/critic/close/r001fwd/`, R001 pose moved 1.2 m along its view; `close/w05fwd/`, W05 pose moved 0.5 m), and full-resolution crops. `scorer/ui/tone_stats.ts` on the round-11 renders (`renders/round-11/critic/tone_stats_round11.json`, `tone_r10_r11.txt`).
6. Wrote `round-11.visual.json`, ran `npm run score -- --round` once (exit 0, 6 min 28 s), read the key only through the scorer's table.

### N1. Round 10 against round 11, as measured

| Check | R10 (scored) | R11 (scored) | Change |
|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no file under `sim/` or `scorer/` changed since `31a44c7`) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32, seventh round |
| 4 Visuals | 13.8 (photo 1.90, tour 2.28, fool 0 of 8) | **13.7** (photo 1.85, tour 2.28, fool 0 of 8) | **-0.1: photo rubric down** |
| 5 Interaction | 100, not excellent; 0 frames > 100 ms, max 83.4 ms | **100, not excellent; 4 of 3137 frames > 100 ms, max 150.0 ms** (last 600 frames) | score 0; **frame spikes worse** (standalone: 5 of 3154, max 133.4 ms) |
| 6 Performance | 0.0 (untrusted, busy machine) | **66.7, trusted** (peak competing 1.46 cores) | +66.7, measuring conditions; 4 of 6 as in round 09 |
| 7 Sourcing | 100 | **100** | 0; 121 source ids (84); 705 items; leakage 0 in 375 files |
| **Overall (builders)** | **66.0** | **77.1** | **+11.1, all of it from check 6 being measured on a quiet machine** |

**Check 1, both figures as asked: 82.4 at the fitted pace 0.75 (on its bound; PASS; lowest KPI 62.1) and 60.4 at neutral pace 1.0 (lowest KPI 0.0; would FAIL).** Unchanged; CAL-08 still NOT CONVERGED (all three values on bounds).

The overall's +11.1 is not a gain in the build: round 09 was 77.1 with the same per-check figures except check 4. The visible product did not move on check 4.

### N2. Check 6: trusted twice; WebGL2 fallback 1 % low unstable

- Standalone (before the renders): trustworthy, peak competing 0.68 cores, mean 0.46. Every run 59.9 fps median and 59.5 fps 1 % low (raw file's own measure): high, medium, low webgpu, medium webgl2, high at 1000x. Phone proxy 59.9 / 10.0, max 433 ms. High tier 511 draw calls, 1.66 M triangles (renderer.info), camera pass 1.15 M (round 10 quiet run: 456, 1.51 M, 1.09 M).
- Scored run (inside `npm run score -- --round`): trustworthy, peak competing 1.46 cores, mean 0.50. Scorer figures (mean of slowest 1 %): high 59.88 / 55.05, medium 59.88 / 51.13, low 59.88 / 55.02, **webgl2 medium 59.88 / 28.80 (15 hitches of 33 to 50 ms)**, high at 1000x 59.88 / 59.52. First view 0.65 s at 50 Mbit/s, 2.66 MB before it (round 10 quiet: 0.395 s, 2.35 MB).
- The WebGL2 fallback's 1 % low swung from about 59.5 to 28.8 between two trusted runs 25 minutes apart on the same bundle. It is not one of the six budgets, but it confirms the open status item (15.0 and 30.0 in earlier measurements): the fallback has hitches that a single run may or may not catch.
- Phone: not measured; the only record is from `df1c81c`, 523 build inputs ago. Check 6 cannot pass without an owner phone run.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R11 | R10 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | top third 0.24 -> 0.85 of the plate (gain), bottom 0.63 -> 4.84 (loss); the stare is gone, the faces are not |
| R002 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.75 | +0.17 | X-braced stand and wheel now in frame as on the plate; frame 1.63 -> 2.33 |
| R003 | 1.5 | 1.5 | 1.5 | 2 | 1.5 | 3 | 1.83 | 1.83 | 0 | near man clothed (braces, apron) +0.5; tone 0.82 -> 2.42 -0.5 |
| R004 | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 | 2.08 | 0 | soiled roof reads as a used ceiling in colour; small in 1914 mode |
| R108 | 2 | 1.5 | 1.5 | 1 | 2 | 2.5 | 1.75 | 1.92 | **-0.17** | near men a heap of white, flat, interpenetrating shapes |
| R110 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.83 | +0.08 | dense bench load (gain); flash-white faces, frame 1.98 (loss) |
| R111 | 1.5 | 1.5 | 1 | 1 | 1.5 | 3 | 1.58 | 1.83 | **-0.25** | frame 0.87 -> 5.84 of the plate; near man a white mannequin |
| R112 | 2 | 1.5 | 1 | 1 | 2 | 3 | 1.75 | 1.92 | **-0.17** | frame 1.27 -> 2.97; near man white, forearm inside torso |
| W01 | 2.5 | 2 | 2 | 2 | 2.5 | 3 | 2.33 | 2.33 | 0 | far end now open and hazy; aisle boxes remain |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | clone row; chests inside backs |
| W03 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.25 | **-0.08** | pale X on every jacket; column blotches gone |
| W04 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.17 | +0.08 | camouflage paint gone (round-10 fault closed) |
| W05 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.33 | 0 | faces better, penetration and cuffs visible |
| W06 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.33 | +0.08 | no man inside the camera (round-10 fault closed) |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | |
| W08 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.33 | 0 | pale X on the near man |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | |

Photo mean **1.85** (1.90), tour **2.28** (2.28). The photo drop comes from the three flash plates R108, R111, R112, each by 0.17 to 0.25, which is above the 0.1 to 0.2 drift round 07 estimated for one critic; the gains (R002, R110) are at or under it. Tour changes are all 0.08, inside drift.

**Tone, render against plate** (median printed luma ratio, `tone_stats`, same measure as rounds 09 and 10):

| View | Frame R10 | Frame R11 | Top R10 | Top R11 | Bottom R10 | Bottom R11 | Near field R11 |
|---|---|---|---|---|---|---|---|
| R001 | 0.41 | 1.78 | 0.24 | 0.85 | 0.63 | 4.84 | 4.94 |
| R002 | 1.63 | 2.33 | 1.27 | 1.82 | 1.42 | 2.38 | 2.65 |
| R003 | 0.82 | 2.42 | 0.76 | 2.11 | 0.79 | 2.61 | 2.93 |
| R004 | 0.92 | 1.15 | 0.98 | 1.18 | 0.80 | 1.12 | 1.18 |
| R108 | 0.81 | 1.51 | 0.72 | 1.41 | 0.96 | 1.57 | 1.47 |
| R110 | 1.13 | 1.98 | 1.04 | 1.67 | 1.12 | 2.22 | 1.70 |
| R111 | 0.87 | 5.84 | 0.91 | 4.17 | 0.63 | 7.49 | 7.66 |
| R112 | 1.27 | 2.97 | 1.82 | 3.03 | 0.81 | 3.01 | 4.08 |

**Mean |log2(render/plate)|: whole frame 0.43 -> 1.15, top third 0.54 -> 0.91. Every plate now prints brighter than its photograph.** This is the expected, declared consequence of the sourced photo chain (D080, D082 ruling 1); I report it as the regression it is and do not propose to move any chain parameter. The round-10 measure and this one are the same script on the same plate crops.

### N4. Answers to the chief architect's five questions

**Q1. Cloth and body penetration: does a viewer see it? Yes, at R108, R110 and R112, and at W02, W03, W05 and W08. At R001, R003, R004 and R111 I can't confirm it at the matched resolution.**
- **R108, near men (left half):** six or more men overlap so tightly that arms pass through the backs of the men in front. In the colour view (`renders/round-11/critic/R108_colour_near.jpg`) the near men's heads are sunk under their caps into their shoulders and each man's forearms come out of the neighbour's jacket. In 1914 mode it is a white heap of cut-out hands and caps (`renders/round-11/critic/R108_near_men.jpg`, `renders/round-11/critic/R108_A_t1800_colour.jpg`). This is the worst case and decided P06 at 0.99. It is partly a placement fault (men about 2 m from the lens since the camera moved one bay, D068, and stacked closer than the plate's 3.3 ft heads), not only cloth.
- **R112, near man (left, white):** his right forearm disappears into his torso and only the hand shows at his side (`renders/round-11/critic/R112_near_man.jpg`). This is the "working forearm inside loose cloth at belly and hip" of D088, visible at a matched camera.
- **R110, near man (left of the bench):** his lower arm runs into a pale cloth shape at his waist (`renders/round-11/critic/R110_near_men.jpg`).
- **R001:** no limb is clearly inside cloth at 1600 px. The near man's apron is a crumpled pale sheet at his waist (`renders/round-11/critic/R001_near_men.jpg`). At the close pose the white shirt shows through the waistcoat's armhole as a jagged wedge, and the apron edge is saw-toothed (`renders/round-11/critic/close/r001fwd/pose_A_t1800_colour.jpg`, left third).
- **W05:** the second back-row man's cap brim sits inside his forehead. The lower-left man's head and ear are inside the neighbour's cap. The sleeve ends are star-shaped spikes with a pale lining showing (`renders/round-11/critic/W05_back_row.jpg`, `renders/round-11/critic/W05_near_men.jpg`).
- **W03, W05, W08:** every dark jacket shows a pale four-pointed star or X at the chest, the same on every man (`renders/round-11/critic/W03_centre.jpg`). It reads as the shirt and collar pushing through the jacket front. I can't tell from the image which layer is at fault.
- **W02:** in the left row each man's chest passes into the back of the man in front.
- Verdict: 71.9 per frame shows. What a viewer sees first is not skin through cloth but men through men (R108, W02, W05), the white X under-layer, and the hidden forearm (R112).

**Q2. Faces: what reads wrong first?**
- At the matched cameras (R001 at 1600 px, `renders/round-11/R001_A_t1800_photo1914.png`), the first tell is **sameness**: smooth doll faces, all with the same downcast tilt under the same cap angle. The three expressions can't be told apart at this distance. Round 10's back-row stare is gone. In the flash plates the faces are blown to white, so nothing reads.
- At about 0.6 m (`renders/round-11/critic/close/r001fwd/pose_A_t1800_colour.jpg`, `renders/round-11/critic/close/w05fwd/pose_A_t1800_colour.jpg`), the faults read in this order:
  1. **Lid lines:** a pale lower-lid rim under a dark upper line makes the eyes look outlined, and on the back-row man at W05 like a second pair of eyes.
  2. **Mouth line:** a dark slit with a pale notch at the upper lip that reads as a scar.
  3. **Head shape:** faceted cheek and jaw planes, flat polygonal ears, and caps sitting into the forehead.
  4. **Skin:** flat orange or grey-pink with no variation.
  5. **Expression:** one downcast face.
- Better than round 10: no pupils off the eye, softer brows, no mouth-corner notches.

**Q3. Roof underside after bake 18.**
- **R004:** yes, in colour the deck and members read as a used, darker and warmer shop ceiling rather than a clean painted one (`renders/round-11/critic/R004_B_t1800_colour.jpg` against `renders/dev/light/bake18/before/R004_B_t1800_colour.jpg`). Members are still lighter than the deck, as on the plate. It is still an empty regular grid with a row of domed lamps where the plate is a dark tangle. In 1914 mode the change is small (top third 1.18 of the plate).
- **R108:** hardly visible to the eye in either mode. The roof band in 1914 mode prints pale (top 1.41).
- **R001:** not worse to my eye. The roof is barely in the frame and the colour views before and after are nearly the same (near faces a shade darker). R001 in 1914 mode is much brighter than in round 10 (frame 0.41 to 1.78). That is the photo chain (D082), not the bake.

**Q4. 1914 mode against each plate, closest to furthest (frame ratio), with the first tell:**
1. **R004, 1.15.** Closest. First tell: the row of domed lamps over an empty, regular roof and a clean plank floor.
2. **R108, 1.51.** First tell: the white heap of near men.
3. **R001, 1.78.** First tell: doll faces in one tilt, then a light floor where the plate's is black.
4. **R110, 1.98.** First tell: flash-white flat faces and arms of the near men.
5. **R002, 2.33.** First tell: the clean pale plank floor in sharp perspective.
6. **R003, 2.42.** First tell: a flat mid-grey room where the plate is near black, with evenly spaced men.
7. **R112, 2.97.** First tell: the white mannequin in the foreground.
8. **R111, 5.84.** Furthest. First tell: a pale grey room around a white mannequin where the plate is the darkest of the set.

**Q5. The five faults a viewer sees first, ranked by how much fixing each would move a viewer:**
1. **Flash plates print the near men white and flat, and the 1914 mode is pale overall.** This decided P03, P06 and P07 by itself. Where: `R108_A_t1800_photo1914.png` left half; `R111_B` and `R112_B` lower left; `R110_B` near faces. The frame error over eight plates is 1.15 log2. The near figure in every flash plate is the brightest, flattest thing in the frame; on the plates it is a modelled face.
2. **Faces and heads:** sameness at the matched cameras; lid rims and the mouth notch at 0.6 m. Decided P05 at 0.99. Where: `R001_A_t1800_photo1914.png` near group; `tour/W05_A_t1800_colour.png` foreground.
3. **Men inside men and clone stance.** Where: R108 near group; `tour/W02_A_t1800_colour.png` both rows; W05 caps in heads; the white X on every jacket (W03, W05, W08); R112's hidden forearm.
4. **Clean, pale, even plank floors.** Where: R001 bottom (4.84 of the plate); R002 lower half; R003; W02 left third; W01 right half. D085 withdrew "too clean" as a brightness fault; as a texture fault it stands: no oil, no wear paths.
5. **Order and emptiness:** regular empty roofs with rows of domed lamps (R004, R111, R112 top) and men spaced with daylight between them (R003, W10). Bench loads improved (R110) and are no longer the headline.

### N5. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %.** Mean confidence 0.94 (round 10: 0.94). The least certain pair was P08 (R002) at 0.80, the smallest image, and the new stand and wheel in the render made it harder. I disclose that I leaned on round 10's words there. The three flash plates were decided by the white near men (P03 0.97, P06 0.99, P07 0.95). R001 (P05) was decided at 0.99 by the faces, for the fourth round running.

### N6. Everything that is worse than round 10

- **Photo rubric 1.90 -> 1.85; check 4 13.8 -> 13.7.** R108 -0.17, R111 -0.25, R112 -0.17.
- **Tone against the plates: frame 0.43 -> 1.15, top third 0.54 -> 0.91 (log2).** All eight plates are now brighter than their photographs. R111 is 5.84 times the plate, R112 2.97 and R003 2.42 (each was within 0.3 of 1 in round 10 except R112).
- **R108 near men unreadable** after the camera move (D068) together with the flash dose chain (D082).
- **New cloth tells:** the white X at the chest of every jacket; star-shaped spiky cuffs with pale lining (W05).
- **Check 5 frame spikes:** 4 of 3137 frames over 100 ms, max 150 ms in the last 600 frames (round 10: 0, 83.4 ms). Standalone: 5 of 3154 (1 excluding loads), max 133.4 ms. 0 console errors. Not a score change, because excellent is withheld anyway.
- **WebGL2 fallback 1 % low 28.8 fps in the scored run** (59.5 standalone).
- **High-tier draw calls 456 -> 511, triangles 1.51 M -> 1.66 M** (quiet runs). No budget is affected.
- **Unchanged:** check 1 at neutral pace and check 3's State B arm (seventh round). The phone record is staler (523 inputs).

**Gains:**
- R001's back-row stare is gone.
- R003's near man reads clothed.
- R002 has its stand and wheel.
- R110's bench is dense.
- W04's camouflage paint is gone.
- W06 has no man inside the camera.
- Faces at 0.6 m no longer have off-eye pupils or corner notches.
- R004's ceiling reads used in colour.
- Check 6 is trusted at 66.7.
- No visible contact-shadow noise from GTAO at 6 samples (D081 item 2) at W02, W05 or the close poses. I did not inspect every waypoint for it at full resolution.

### N7. Guardrails and scorer coverage

1. **Leakage: clean.** The scorer scanned 375 files with 0 hits. My own grep of the 109 changed text files under `sim/`, `world/`, `ui/`, `assets/` and `scorer/` since `31a44c7` for the twelve target value forms found 0 hits. No file under `sim/` or `scorer/` changed.
2. **Photo chain (D080, D082):** the withdrawn per-camera exposure key is kept in `world/src/photo1914.params.json` only under its withdrawn block. The flash plates are dosed by Crabtree's rule, not by a per-plate charge. No new plate-fitted input found.
3. **Still drawn from the plates themselves (disclosed earlier, not new):** the reproduction stage's paper white and per-page ink black are measured inside each plate's crop (`photo1914.params.json`, halftonePage). That is a property of the reproduction medium, not of the scene, but it is an output-side value read off the images the score compares against. I note it for the record; no finding.
4. **Bake 18 soiling (D089):** the factors cite S329; which factor goes on which face, the tint, and "clean = low end of range" are marked estimate with low confidence, as D089 states. The double-count caveat stands.
5. **Coverage gap unchanged (guardrail 2):** check 7 still does not count `world/lighting/` or `world/materials/`.

### N8. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; every subtest >= 90; State B causal arm below noise |
| 4 | **FAIL** | photo 1.85, tour 2.28 (both < 3.5), fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent |
| 6 | **FAIL** | desktop met (trusted); phone not measured |
| 7 | **PASS** | 705 of 705; leakage clean |

**Slice 1 does not pass its gate.** It fails on check 4 (every gate) and check 6 (phone).

### N9. Highest-value fixes per role (ranked)

**Lighting / photo chain**
1. Find why the flash plates print the near man paper white and shadowless (R108, R111, R112, R110). Check, without fitting, which subject distance the Crabtree dose is computed for at each camera after the camera moves (R108 now has men at about 2 m). Check whether the flash has the falloff and the modelling a pan off the lens axis gives. The plates show the nearest faces modelled, not burnt.
2. The R001 camera-side light conflict (D087) stays the main daylight question. Do not move chain parameters to bring the ratios back (D082).

**Crowd builder**
1. Spacing and overlap between men at R108 and W02. No man's body may pass through another's (a per-frame man-against-man test, like the camera clearance check).
2. The forearm path in the bent clips (D088 ruling 2): R112's hidden forearm, R110's arm in cloth.
3. The white X at the jacket front, the spiky cuffs with pale lining, and caps sitting into foreheads (W03, W05).
4. Face texture: soften or remove the pale lower-lid rim and the upper-lip notch (D088 ruling 3). Then vary head tilt and cap angle so the R001 row is not one face.

**Machinery / environment**
1. The R108 camera move (D068) put the first man about 2 m from the lens. Re-check the plate's first man against the render's first man before anything else is judged at R108.
2. The dark boxes in the R108 / W01 aisle (sixth round).

**Materials**
1. Floor texture: oil, wear paths and dust where people walk and work (R001 bottom, R002, W02). This is a texture fault, not a brightness fault (D085 item 4).

**Frontend / performance**
1. The WebGL2 fallback's hitches (28.8 vs 59.5 fps 1 % low across two trusted runs).
2. The check-5 frame spikes up to 150 ms.
3. Ask the owner for a phone run on this build.

**Chief architect**
1. Decide whether R108 is scored at its new pose (fixed points stale, D070) or re-registered first.
2. Keep the rule that nothing else runs during a round: it gave a trusted check 6 this time.

### N10. What I did not finish or could not verify

- **Tour against round 10 image by image:** not possible. The round-10 tour PNGs are not on disk, so the tour is scored against round 10's notes and crops. Tour scores were held where I saw no named change.
- **Close faces:** two poses (R001 +1.2 m, W05 +0.5 m). I estimated the distance from the frame (about 0.5 to 0.7 m to the nearest face); I did not measure it.
- **Penetration per frame:** not measured by me. My statements are from what is visible.
- **The white X on the jackets:** I can't tell whether it is the shirt layer, the collar or a texture.
- **GTAO noise:** checked at W02, W05 and the close poses only.
- **One critic, one scale:** changes of 0.08 are inside drift. The R108, R111 and R112 drops are not.
- **Blindness:** before the picks I had read round 10's notes and picks and D063 and D080 to D089, which describe renders and plates in words and figures. Knowledge of the R001 NARA print from training can't be excluded.
- No Blender run, no `check:photo`, no phone run.
