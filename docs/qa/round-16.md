# QA round 16: scorer output

- Commit: `6582933cfc2d4f3ff59cf21672b072406ab2fd2c` (working tree had uncommitted changes)
- Date: 2026-12-16T01:07:30.087Z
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
| 4 | Lifelike visuals | 14.6 | FAIL | photo rubric 1.98 (8 photos), tour rubric 2.33 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 33.3 | FAIL | 2 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **71.7** | |  |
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

photo rubric 1.98 (8 photos), tour rubric 2.33 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.98 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.33 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 16; before picking had opened only renders/round-16/blind/P01..P08.png (no round-16 or earlier render image, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, no blind key of any round); no tone statistics run before the picks; had read round-15.md (with its picks, per-view notes and R004 tells), round-15.picks.md, round-15.visual.json, the round-15 critic's notes script and D149-D159 describing the renders and the R004 plate in words and figures, the render logs (path, size, sim hash) and sidecar JSON text; picks recorded in docs/qa/round-16.picks.md and committed (6582933c) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 15's words for the renders matched several pairs. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-16/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-16/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-16/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-16/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 |
| R108 | renders/round-16/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-16/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-16/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-16/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-16/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-16/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-16/tour/W03_A_t1800_colour.png | 3840 | 2.25 |
| W04 | renders/round-16/tour/W04_A_t1800_colour.png | 3840 | 2.25 |
| W05 | renders/round-16/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-16/tour/W06_B_t1800_colour.png | 3840 | 2.58 |
| W07 | renders/round-16/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-16/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-16/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-16/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: e5b8c59c24: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 16; before picking had opened only renders/round-16/blind/P01..P08.png (no round-16 or earlier render image, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, no blind key of any round); no tone statistics run before the picks; had read round-15.md (with its picks, per-view notes and R004 tells), round-15.picks.md, round-15.visual.json, the round-15 critic's notes script and D149-D159 describing the renders and the R004 plate in words and figures, the render logs (path, size, sim hash) and sidecar JSON text; picks recorded in docs/qa/round-16.picks.md and committed (6582933c) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 15's words for the renders matched several pairs., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R110 | left | 0.96 | left | no |
| P02 | R111 | right | 0.96 | right | no |
| P03 | R112 | left | 0.96 | left | no |
| P04 | R002 | left | 0.9 | left | no |
| P05 | R004 | left | 0.9 | left | no |
| P06 | R001 | left | 0.99 | left | no |
| P07 | R108 | left | 0.94 | left | no |
| P08 | R003 | left | 0.94 | left | no |

Not met:

- photo rubric >= 3.5: 1.98
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.33
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `ac513dae-c485-4de0-ab71-dcf66a5c0347` in this invocation (commit 6582933cfc, 152 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 28 ms after the first view (first view 2866 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 1.001 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.0 s (wall): proxies max 0, held max 0 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.645; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 148; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.2 % / 62.5 %; operations completed 26 / 28; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29034800: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29167400: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29034800: report window 28800000-29034800, units 9 (headless seed 1: 9 since the origin, 1075 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58443" ms left after the play check; resolved  |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 3 of 3394, max frame 116.60 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

2 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `fe2bdb41-2c79-4ae8-9789-1b1105f255a3`, idle: peak competing load 0.75 cores, mean 0.42 (threshold 4 cores in any 5 s interval, 34 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 56918009 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 100 %, mean 87.6 % over 34 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: ghostty (up to 0.09 cores, 30 interval(s)), Brave Browser (up to 0.09 cores, 20 interval(s)), runningboardd (up to 0.08 cores, 30 interval(s)), WindowServer (up to 0.07 cores, 34 interval(s)), loginwindow (up to 0.05 cores, 5 interval(s)), Brave Browser He (up to 0.04 cores, 3 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1198 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 47.79 fps | mean of the slowest 1 % of 1198 frames; 99th-percentile figure 59.52 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | not measured | 3.13 s | max(ready 3129, first frame 3129, world built 800) ms; 7551565 bytes before the view, minimum wire time 1208 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted |
| total download streamed progressively | NO | 36033476 bytes after the first view | 7551565 bytes before the first view, 43585041 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 727 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 727 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 727 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1198 | 59.88 | 47.79 | 59.52 | 33.40 | 534 | 1123687 |
| webgpu medium | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 514 | 1002077 |
| webgpu low | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 195 | 563877 |
| webgl2 medium | 60x | 1199 | 59.88 | 51.15 | 59.52 | 33.30 | 509 | 1006427 |
| webgpu high | 1000x | 598 | 59.88 | 44.81 | 59.52 | 33.40 | 531 | 1116457 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1198 | 3 | 33.2 / 33.3 / 33.4 | 7 / 22 / 36 | 133 / 375 / 617 | 0 | 0 | 461, 468, 504 |
| webgpu medium | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu low | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgl2 medium | 60x | 1199 | 2 | 33.3 / 33.3 / 33.3 | 32 / 32 / 32 | 550 / 550 / 550 | 0 | 0 | 408, 440 |
| webgpu high | 1000x | 598 | 2 | 33.3 / 33.3 / 33.4 | 19 / 19 / 19 | 333 / 333 / 333 | 0 | 0 | 491, 510 |

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (123 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S336, S337, S338, S343, S346: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6456 numbers in world/layout/*.json: sourced 856 (13.3 %), estimate 5600 (86.7 %; 1612 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 86.7 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 506 files; 0 allowlisted hits)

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
| background_se.json | 1612 | 0 | 1612 (1612) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| chassis_B.json | 70 | 42 | 28 (0) | 0 (0) | 60.0 % | 40.0 % | 0.0 % | 40.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 11 | 0 | 11 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 401 | 211 | 190 (0) | 0 (0) | 52.6 % | 47.4 % | 0.0 % | 47.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 538 | 417 | 121 (0) | 0 (0) | 77.5 % | 22.5 % | 0.0 % | 22.5 % |
| **all** | 6456 | 856 | 5600 (1612) | 0 (0) | 13.3 % | 86.7 % | 0.0 % | 86.7 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.98
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.33
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: load.first (first interactive view <= 8 s at 50 Mbit/s) not met: 3.13 s; max(ready 3129, first frame 3129, world built 800) ms; 7551565 bytes before the view, minimum wire time 1208 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted
- Check 6: load.progressive (total download streamed progressively) not met: 36033476 bytes after the first view; 7551565 bytes before the first view, 43585041 by the end of the progressive load
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 727 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 727 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-16. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md`, and I did not open the July 1914 magneto photographs. No web request, no download, no Blender. All scored renders are of `e5b8c59c` (head of `main` at the start, clean tree; sidecars `treeClean: true`). The scorer header names `6582933c`, my commit of the picks file (docs only); "uncommitted changes" there are my untracked round-16 inputs (visual file, blind key, standalone ui file, renders). The scorer was run as round 15 ran it, `npm run score -- --round` (the scorer takes the next free number, 16; it parses no number after `--round`).

**Machine.** On mains throughout: `pmset -g batt` read "AC Power, 100 %, charged" at 00:47 UTC (start; load average 1.97 / 2.95 / 4.45), 01:00 UTC (before the scored run; 2.90 / 3.17 / 3.66), 01:07 UTC (after it; 4.14 / 3.52 / 3.58), before each of the four extra check 6 runs (01:07, 01:10, 01:13, 01:16) and at 01:19 after them. Quiet: nothing else of the project ran; no Blender; only the owner's Vite server on 5391 (pid 78694) and the node listener on 7265 (pid 20939), neither mine, neither touched. One browser job at a time; none of mine left running.

Method, as in round 15:
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu), the ten waypoints (colour, 3840 px), the critic-only colour R001, R004, R108 and the two close poses (`npm run render`, script `build/qa16/render_all.sh`), without opening any image. Sim state hashes equal round 15's (64cb68d15d545507 State A, f28918d7f25d02ad State B; no `sim/` or `scorer/` change since round 15).
2. `npm run blind:pairs -- --round 16 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-16/blind/P01..P08.png`, wrote and committed `docs/qa/round-16.picks.md` (6582933c) before opening anything else. I opened no blind key of any round this session.
3. `npm run check:ui -- --round 16 --skip-build --json docs/qa/round-16.ui.standalone.json`, then `npm run check:photo -- --skip-build`. **No standalone check 6 before the scored run**, unlike round 15: the brief asks for five check 6 runs in one session counting the scored one, so the four others come after it (step 7).
4. Scored the matched views on sheets of plate | round-15 render | round-16 render, and the tour on round-15 | round-16 pairs (scratch in `build/qa16/`, not committed; plates are reference only). Pixel-difference grids r15 -> r16 per view to find what moved before judging it by eye (`build/qa16/pdiff.log`).
5. `scorer/ui/tone_stats.ts` on the round-16 renders (`renders/round-16/critic/tone_stats_round16.json`, `tone_r15_r16.txt`), and a sharpness measure of plate, round 15 and round 16 at the render's size (`build/qa16/sharpness.mjs`).
6. Wrote `round-16.visual.json`, ran the scorer (exit 0, 01:00 to 01:07 UTC), read the key only through the scorer's table.
7. After the scored run: `npm run check:perf -- --skip-build --json docs/qa/round-16.perf.repeat-N.raw.json` four times back to back (N = 2 to 5; **without `--round`, which would overwrite the scored `round-16.perf.raw.json`**; its checksum is unchanged), then first-view captures with round 15's script plus draw counts (`build/qa16/firstview.ts`; `renders/round-16/critic/firstview/`).

### N1. Rounds 13 to 16, as measured

| Check | R13 | R14 | R15 | R16 (scored) | Change R15 -> R16 |
|---|---|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 PASS | 82.4 / 62.1 PASS | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no `sim/` change; CAL-08 still NOT CONVERGED, all three fitted values on their bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | 60.4 / 0.0 | 60.4 / 0.0 | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | 99.7 | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32, twelfth round |
| 4 Visuals | 14.5 | 14.6 | 14.8 (photo 1.98, tour 2.34) | **14.6** (photo 1.98, tour 2.33, fool 0 of 8) | **-0.12** (tour -0.017) |
| 5 Interaction | 100 | 100 | 100; 3 of 3401 > 100 ms | **100, not excellent; 3 of 3394 > 100 ms incl. loads, 0 excl., max 116.6 ms** | 0 |
| 6 Performance | 0.0 (battery) | 33.3 | 33.3 | **33.3 (2 of 6)** | 0 |
| 7 Sourcing | 100 | 100 | 100 | **100**; leakage 0 in 506 files | 0 |
| **Overall (builders)** | **66.1** | **71.7** | **71.7** (71.69) | **71.7** (71.67) | **-0.02** |

**The build is flat, a hair down.** The only score that moved is check 4, down 0.12, all of it two tour views where D152's new pipe drop hangs in mid-air (N3, N5). No check changed its pass state.

### N2. Check 6: 2 of 6 (33.3), on mains; five runs in one session

Scored run: `trustworthy` false, `busy` false, peak competing 0.75 cores, mean 0.42. As in rounds 12 to 15, `trustworthy` is false only because the load guard refuses the throttled load as not physically consistent: it compares the wire time of the bytes (1,208 ms) with `worldBuiltMs` (800 ms), not with `ready` (3,129 ms). Desktop webgpu high **59.88 / 47.79** (round 15: 47.75): met, thin.

The five runs, back to back (run 1 is the scored one; runs 2 to 5 not scored, not averaged). 1 % low as the scorer computes it (1000 / mean of the slowest 1 % of frames). `readyMs` unthrottled is the first `load` row; the 50 Mbit row is the second.

| Run | UTC | busy | peak / mean competing cores | trustworthy | readyMs unthrottled | 50 Mbit: readyMs / worldBuiltMs / bytes at built | webgpu high 60x: median / 1 % low (frames over 25 ms) | webgpu medium | webgpu low | webgl2 medium | webgpu high 1000x |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 scored | 01:04 | false | 0.75 / 0.42 | false | 2,898 | 3,129 / 800 / 7,551,565 | 59.88 / **47.79** (3) | 59.88 / 59.52 | 59.88 / 59.52 | 59.88 / 51.15 (2) | 59.88 / 44.81 (2) |
| 2 | 01:07 | false | 0.86 / 0.43 | false | 2,952 | 3,086 / 765 / 7,551,565 | 59.88 / **51.15** (2) | 59.88 / 59.52 | 59.88 / 59.52 | 59.88 / 47.77 (3) | 59.88 / 39.87 (3) |
| 3 | 01:10 | false | 2.44 / 0.47 | false | 3,100 | 3,211 / 732 / 7,551,565 | 59.88 / **29.92 (205)** | 59.88 / 59.52 | 59.88 / 59.52 | 59.88 / 42.21 (5) | 59.88 / 39.87 (3) |
| 4 | 01:13 | false | 1.10 / 0.58 | false | 3,663 | 3,782 / 806 / 7,551,565 | 59.88 / **29.94 (261)** | 59.88 / 59.52 | 59.88 / 59.52 | 59.88 / 47.79 (3) | 59.88 / 39.84 (3) |
| 5 | 01:16 | false | 1.65 / 1.00 | false | 3,779 | 3,884 / 831 / 7,551,565 | 59.88 / **29.93 (292)** | 59.88 / 59.52 | 59.88 / 59.52 | 59.88 / 39.89 (6) | 59.88 / **29.94 (138)** |

readyMs per tier (unthrottled `loadByTier`, high / medium / low): run 1 2,854 / 2,858 / 2,695; run 2 2,880 / 2,895 / 2,680; run 3 3,326 / 3,231 / 2,904; run 4 3,626 / 3,684 / 3,104; run 5 3,699 / 3,513 / 3,012.

What the five runs show (measured; the cause is not mine to settle):
- **The D150 slow state (1 % low about 30, hundreds of 33 ms frames) occurred in 3 of 5 runs on the high-tier 60x tour (runs 3, 4, 5) and in 1 of 5 on the high-tier 1000x tour (run 5).** Each time it was there from the first frames of the tour (first long frame at index 0, 3 and 1). Medium and low tiers never entered it, in any run, including the medium run that follows the slow high run within seconds. In runs 3 and 4 the high 1000x tour at the end of the same invocation was back to clean (3 long frames). So it is not a state that, once entered, stays; and it hits the high tier only.
- It did not appear in the first two runs (the first about 4 minutes into my browser work of the session) and appeared in every run after about 10 minutes of back-to-back runs. `readyMs` drifted upwards over the same runs (unthrottled 2,898 -> 3,779; 50 Mbit 3,129 -> 3,884), with low competing CPU. Both fit a machine state reached by our own sustained load (thermal or clock), D150 ruling 3's "ours" reading; five runs do not prove it. A photo-analysis daemon (`mediaanalysisd`, up to 1.0 core) ran in runs 4 and 5 only; run 3 entered the slow state without it.
- **Consequence: the desktop pass of check 6 rests on which state the GPU is in when the scored run starts.** Scored here at 47.79 (met). Had run 3, 4 or 5 been the scored one, desktop 1 % low would read about 30 and check 6 would fail its desktop budget (1 of 6 met). On this evidence the high tier is over budget on this machine in the slow state, and the slow state is common in a working session.
- WebGL2 medium 1 % low: 51.15, 47.77, 42.21, 47.79, 39.89 (2 to 6 frames of 33 ms per run): below 45 in 2 of 5; not a budget. Round 15 scored 51.11.
- Webgpu high at 1000x below 45 in all five runs (44.81, 39.87, 39.87, 39.84, 29.94). Not a budget; a 10 s run, so three long frames decide it (D150).

**First view (scored): 3.13 s (ready 3,129 ms) at 50 Mbit/s** (round 15: 3.14 s, 3,137 ms), refused by the guard as before. **Bytes before the first view on the 50 Mbit row: 7,551,565, against round 15's 10,217,104: -2,665,539 (-26.1 %), and below round 14's 9,997,896.** By request: the background lightmap `shop_se.bg.lm.webp` (-2,883,636) replaced by its low atlas `shop_se.bg.lm.low.webp` (+211,986); `index.js` +6,111. D151 recorded 7,589,576 on its branch: borne out. Request count 175 both rounds. Bytes after the view 36,033,476 (round 15: 33,088,318), whole load 43,585,041 (+279,619); `completeMs` at 50 Mbit 9,203 (round 15: 8,721). Bundle 56,837,472 -> 56,918,009 (+80,537).

Phone: **not measured; no phone device available to me.** The only record is now 727 build inputs old.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R16 | R15 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 16 % of pixels, photo mode only: crisper edges, smoother pixel grain (N6 d) |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | much softer at 1:1 (its own blur, D156); tone unchanged |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.92 | 0 | cap speck gone (`R003_heads_r15_r16.jpg`) |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.17 | 0 | **new dark pipe drop at the centre of the overhead, hiding a lamp** (`R004_overhead_r15_r16.jpg`) |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 | 2.08 | 0 | near group re-posed; colour dots gone (`R108_near_r15_r16.jpg`, `R108_faces_colour_r15_r16.jpg`) |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | cap specks gone (`R111_R112_head_r15_r16.jpg`) |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.92 | 0 | cap specks gone; band ends in the drop the plate shows (`R112_top_r15_r16.jpg`) |
| W01 | 2.5 | 2 | 2 | 2 | 3 | 3 | 2.42 | 2.42 | 0 | |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | three stances, not one stoop; still one trunk and coat; a head buried in a neighbour's back (`W02_row_r15_r16.jpg`, `W02_nearpair_r16.jpg`) |
| W03 | 2 | 2 | 2 | 1.5 | 3 | 3 | 2.25 | 2.25 | 0 | |
| W04 | **2** | 2.5 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.33 | **-0.08** | **the D152 drop: a large dark column hanging in mid-air at the top centre** |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W06 | 2.5 | 2.5 | 2.5 | 2 | 3 | 3 | 2.58 | 2.58 | 0 | member now ends in a short hanging drop, itself ending in mid-air |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | |
| W08 | **2** | 2.5 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.42 | **-0.08** | **the D152 drop near the camera: a wide open-ended column ending just above the men's heads** |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | |

Photo mean **1.98** (1.98), tour **2.33** (2.34). Two views down by one half-step each, none up. As before, I moved a score only where a named fault was gone or a new one appeared, and a fault had to matter at the view's scale: the cap specks are gone (three views) but the pale near man in crossed braces from behind decides people at R003, R111 and R112, and the specks were never what held those scores.

**Tone against the plates** (same measure as rounds 09 to 15): **mean |log2(render/plate)| whole frame 0.364 -> 0.343 (closer), top third 0.302 -> 0.312 (further).** R108 top 0.75 -> 0.67, R111 top 1.66 -> 1.57, R112 top 1.15 -> 1.08, R001 frame 1.51 -> 1.45; R001 bottom third 3.88, unchanged for five rounds. The movements are small and come with the new blur (no lighting change).

**Per plate, the three strongest tells (blind pair, then confirmed on the plate sheet), against round 15's:**

| Plate | Pair | Tell 1 | Tell 2 | Tell 3 | Round 15's tells |
|---|---|---|---|---|---|
| R001 | P06 | every man in one broad flat cap, smooth evenly lit faces (near man's eyes sideways out of frame) | clean square bins in perfect perspective, pale plank floor | fold-free white sleeve | all **same**; faces a little more faceted at the crisper print blur |
| R002 | P04 | X-braced stand with a flat disc on top | one man in a white shirt and braces | clean floor, even empty room | all **same** at pair size; at 1:1 softer (closer to the plate's softness), not visible in the pair |
| R003 | P08 | men from behind in identical crossed braces | even row of pale discs on a tidy bench | empty, evenly grey room | all **same**; the cap speck (not a top tell) gone |
| R004 | P05 | open, deep, evenly lit hall with a regular row of domed lamps | plank floor with bright seams converging in perfect perspective | crisp, separate men in white shirts and dark vests | all **same**; plus a new minor tell: a dark column at the centre of the overhead (the D152 drop) |
| R108 | P07 | one flat-topped cap shape, smooth evenly lit faces | all at the same lean, shoulder to shoulder | clean smooth trough walls, regular bright roof glazing | all **same** |
| R110 | P01 | tidy pale blocks and boxes on a clean bench | smooth figures in one cap shape standing apart | clean plank floor in perfect perspective | all **same** |
| R111 | P02 | pale near man in crossed braces and apron from behind, the brightest smoothest shape | sparse bench with a few pale objects | even plank floor with bright seams | all **same**; specks gone |
| R112 | P03 | the same pale near man in braces and apron from behind | tidy bench with a few blocks | smooth figures, regular glazing and lamps | all **same**; specks gone |

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %, ninth round at 0. Mean confidence 0.944** (round 15: 0.943). Per plate, round 15 -> 16: R001 0.99 -> 0.99, R002 0.90 -> 0.90, R003 0.94 -> 0.94, **R004 0.90 -> 0.90**, R108 0.94 -> 0.94, R110 0.95 -> 0.96, R111 0.96 -> 0.96, R112 0.96 -> 0.96. Least certain: P04 (R002) and P05 (R004), both 0.90.

**R004, the target plate: confidence 0.90, unchanged.** The three tells, most decisive first, as seen in the pair before I knew which was which and confirmed on the plate sheet (`build/qa16/sheet_R004.jpg`, scratch):
1. **Depth and light of the vista.** A long, open, evenly lit hall with a regular row of identical bright domed lamps running to a vanishing point, against the plate's shallow, closed, dark space with a pale panel at the back. This decided P05, as it decided P04 in round 15.
2. **The floor.** Planks with bright, regular seams converging in perfect perspective and lit evenly to the far end, against a dark, seamless floor with scraps of paper.
3. **The men.** Crisp, separated men in white shirts and dark vests, each standing alone at the line, against one tight, dark, motion-blurred group in coats.
Next after these: the overhead now has two heavy dark elements where the plate has thin members, the diagonal member and the new drop hanging below its end near the centre (it hides the second lamp; the plate is pale there). I saw it in the pair and it did not decide the pick. None of the three main tells was touched by any merge since round 15. **I still do not expect R004 to fool a strict viewer.**

### N5. Everything that is worse than round 15

- **Check 4 -0.12: W04 and W08 geometry 2.5 -> 2** (D152). The pipe drop placed for R112 is seen from the tour as a large dark open-ended column hanging in mid-air: at W04 at the top centre above the lamps, at W08 close to the camera just above the men's heads. D152's agent and the merge looked at R004 and R111 only. At W06 the member's end now carries a short drop that itself ends in mid-air: the "ends in mid-air" fault moved, it did not go.
- **R004: the drop reads as a tell (minor)**, a dark column at the centre of the overhead where the plate is pale.
- **Check 6 is fragile in a working session:** the high tier was in the slow state in 3 of 5 runs (N2). The scored run happened to be clean.
- **Load time drifts upwards over back-to-back runs**: `readyMs` 2,898 -> 3,779 unthrottled over five runs; first runs equal round 15.
- **Whole-load bytes +279,619 and `completeMs` at 50 Mbit +482 ms** (both atlases are now fetched, D151's stated cost, plus the late drop and cap).
- **WebGL2 medium 1 % low below 45 in 2 of 5 runs**; webgpu high 1000x below 45 in 5 of 5 (scored 44.81; round 15 44.84). No budget.
- **Unchanged:** check 1 at neutral pace (60.4 / 0.0); check 3's State B arm (twelfth round); fool rate 0 (ninth round); R001's lower third (3.88 x the plate); W10 sheet; the R108 fixed points (stale, the owner's).

**Gains:**
- Bytes before the first view -2.67 MB (-26 %) at the same ready time (D151).
- Cap specks gone at R003, R111 and R112 (D157), the first round without them.
- R108 colour faces without the dot pattern (D159).
- W02 row no longer one stoop (D154).
- Pixel-scale texture of the photo mode now at the plates' level (D156; N6 d).

### N6. The change list, judged (items a to h of the brief)

(a) **W02 near row (D154): better, not enough.** The near men now differ in step length and knee bend (upright, deep bend, upright...), so the row no longer reads as one stoop. They still read as copies: one trunk bend, one arm set, one coat at different leg settings; the second man from the right bows with his blocky head and neck into the back of the near man; the dark coat still overlaps the man in the white shirt. People held at 1.5 (`W02_row_r15_r16.jpg`, `W02_nearpair_r16.jpg`).

(b) **Hair specks and cap patches (D154, D157): better, gone.** R111 (two specks), R112 (two specks) and R003 (one patch on the near right man's cap) are clean at 3x (`R111_R112_head_r15_r16.jpg`, `R003_heads_r15_r16.jpg`). No score moved (see N3).

(c) **R108 near faces (D159): photo mode same; colour better.** In photo mode the faces show a little less mottling than round 15, but they are as smooth and mask-like as before (uniform skin, hard face-to-collar edge), and the near group was re-posed by D154, so I cannot attribute the difference to D159 alone. As a note outside the score, in colour (critic render) the regular dot pattern on the near man's face and collar is gone and the shading is smooth; the brim casts its line on the face. People held at 2 (`R108_near_r15_r16.jpg`, `R108_faces_colour_r15_r16.jpg`).

(d) **Photo-mode softness after D156: sharper at edges on R001, much softer on R002, about the same on the six other halftone plates; smoother at pixel scale on all eight.** Measured at the render's size, plate / round 15 / round 16: 99th-percentile gradient R001 112 / 69 / 109, R002 14.6 / 20.9 / 11.4, R003 38 / 27 / 27, R004 29 / 33 / 31, R108 35 / 37 / 42, R110 35 / 26 / 25, R111 32 / 27 / 28, R112 41 / 35 / 37; mean |Laplacian| (pixel-scale texture, mostly grain) plates 0.8 to 1.9 and 8.7 on R001, round 15 8.4 to 9.5 and 17.9, round 16 0.6 to 1.9 and 10.7 (`build/qa16/sharpness.log`). The blur now acts after the grain, so the grain is smoothed to the plates' level; that is the largest measured change of the photo mode this round. **For the comparison:** R001's edges now match its print, which helps the edges and hurts the faces (the facets show more); R002 is now a little softer than its plate (a fact of D156's own figure for that inset, not a fit); the rest move toward the plates in texture. At blind-pair size (the pairs are cut to at most half the smaller height) I could not see any of it: no tell changed. Helps a little in measure, neutral in the pairs. D156 calls the halftone change "about as sharp as before, a little softer": true of edges on six plates, not of R002 (gradient -45 %), and it does not mention the grain.

(e) **The drop and cap of D152, read as a tell? R004: yes** (minor: a dark column at the centre of the overhead, hiding the second lamp where the plate is pale; I noticed it in the blind pair; it did not decide it). **R111: no** (a slightly thicker dark vertical under a far lamp; I did not notice it in the pair). **R112: no** (the band ends in a drop with a flange at the post the plate shows; consistent with the plate). Outside the matched views, at W04 and W08, it is a visible fault (N5). By D152's own condition it comes out.

(f) **First view (D158): same as round 15 on a quiet machine: the room is there in the first shown frame on both backends the scorer uses.** Five fresh loads (WebGPU at 50 Mbit twice, WebGL2 at 50 Mbit, both unthrottled): at the first shown frame (0 ms after ready) `built` true, 376 draw calls and 1.12 M triangles on WebGPU high, 337 draw calls and 0.94 M triangles on WebGL2 medium, 14 stand-in men; by eye shell, line, benches and the far shop are drawn in all five (`renders/round-16/critic/firstview/*_0000ms.jpg`). Round 15 also had the building in all five on a quiet machine; D158's fault needed a held or stalled response, which I did not reproduce. **Load guard against round 15:** ready 3,129 against 3,137 ms at 50 Mbit, worldBuilt 800 against 771 ms, minimum wire time 1,208 against 1,635 ms; refused as before ("not physically consistent"). The D158 fear that the guard would read worse did not happen in the scored run; over the four later runs ready rose to 3.9 s (N2), with no way to tie that to D158.

(g) **Bytes before the first view (50 Mbit row, scorer's request list): 7,551,565 against 10,217,104: -2,665,539 (-26.1 %). Better**, as D151 said (its branch figure 7,589,576; D152's busy-machine 7,900,193). Same in all five runs.

(h) **Frames over 100 ms in check 5: scored run 3 of 3,394 including loads, 0 excluding loads, max 116.6 ms** (round 15: 3 of 3,401, 0, 116.7). Standalone run 4 of 3,398 including loads, 0 excluding, max 116.7 (round 15 standalone 4, 0, 133.4). Same. Excellent still withheld (C4d, C4e supply effect only, and frames over 100 ms in loads).

### N7. Where check 4's points go, ranked

Check 4 = mean(R, F) = mean(29.3, 0) = 14.6. R = 100 x (rubric 2.17 - 1) / 4 over all 18 images. Cost = what raising that dimension to 3.5 everywhere would add to check 4.

| Rank | Cause | Measured | What it costs check 4 (points of 100) |
|---|---|---|---|
| 1 | **Fool rate 0 %** (8 of 8, mean confidence 0.944, ninth round at 0) | F = 0 | up to 50 (10 % fool rate = F 25 = +12.5) |
| 2 | **People** (photo 1.62, tour 1.70): one cap shape and lean (R001, R108), pale near men in crossed braces from behind (R003, R111, R112), men in and over each other (R108, W02, W04), one trunk and coat in the W02 row, smooth mask faces, socks for shoes, talon hands | mean 1.67 | 3.8 |
| 3 | **Materials** (photo 1.62, tour 2.15): clean, evenly lit plank floors with bright seams where the plates are dark (R001 lower third 3.9 x the plate, R004), new-looking paint, no edge wear | mean 1.92 | 3.3 |
| 4 | **Lighting** (photo 1.81, tour 2.30): R001 and R111 too bright; open, evenly lit deep vistas where the plates are murky; no haze | mean 2.08 | 3.0 |
| 5 | **Geometry** (photo 1.88, tour 2.35): regular empty roof grid; members and drops ending in mid-air (W04, W06, W08, R004); R004's open deep aisle | mean 2.14 | 2.8 |
| 6 | **Props** (photo 1.94, tour 2.45): tidy, sparse benches against the plates' tangles | mean 2.22 | 2.7 |
| 7 | Period | 3.00 | 1.0 |
| - | 8 of 20 reference photos | gate, not score | blocks a pass whatever the score |

### N8. Did check 4 move? Repeatability

Check 4 over five rounds: **14.35 (round 12), 14.47 (13), 14.58 (14), 14.76 (15), 14.64 (16)**; fool rate 0 of 8 in all five; mean confidence 0.94 in rounds 13 to 16.
- One rubric half-step on one criterion of one image moves check 4 by 0.06 points. This round's -0.12 is two half-steps down, none up, each tied to an object I can point at.
- **Repeatability: not measured** (I did not re-score the same images blind). My estimate, unchanged from round 15: about +-3 half-steps between two readings of the same build, **+-0.2 points of check 4**. Views that are pixel-identical are held by construction (anchoring, not evidence). Blind confidences repeat to +-0.01 per plate between rounds 15 and 16.
- **Verdict: check 4 is flat** within that repeatability: -0.12 this round, +0.29 over rounds 12 to 16. The fool rate, half the score, has not moved in nine rounds.

### N9. Guardrails and scorer coverage

1. **Leakage: clean as far as I can check.** The scorer scanned 506 files with 0 hits. No `sim/` or `scorer/` file changed since round 15 (`git diff 887a6903..e5b8c59c`). I grepped every line added under `world/`, `ui/`, `assets/` and `sim/` since round 15 for the magneto targets and the public chassis figures 728, 748, 1212: no hit. Not a slice 2 leakage check; only the judge can do that.
2. **Tuned inputs:** none found. D156 takes its blur from the copies' own sharpest interior steps per medium, by a rule written before the values; D156 withdrew the time exposure rather than choose a shorter one, which is the right side of D082. D152's drop is read off R112's plate through the committed camera (estimate, low confidence) and was kept against its own agent's verdict at R004; recorded under (e), not a guardrail finding.
3. **Unsourced, outside check 7's reach (unchanged):** check 7 does not count `world/materials/` or `world/lighting/`; `maxRatio = 10` (D115) still has no `docs/sources.md` entry. The photo mode's lens term (NO SOURCE) is gone (D156): one unsourced input fewer.
4. **Records against measurement:** D151's byte figure borne out (7,551,565 against its 7,589,576). D156's "a little softer" understates R002 and omits the grain (N6 d). D152's "the column is modest in both" was a judgement at R004 and R111 only; the tour shows the same object as a fault at W04 and W08. D158's "the figure of record comes from QA round 16": scored ready 3,129 ms, unchanged.
5. **Scorer readings (unchanged):** the load guard compares wire time with `worldBuiltMs`, not `ready`; by `ready` the load is physical and inside 8 s. Check 6's trust rule ignores power source and the GPU state; a scored run on this machine can land either side of the desktop 1 % low budget (N2). `check_perf --round NN` overwrites the scored `round-NN.perf.raw.json` if run after the scorer: harmless before, a trap after (I avoided it). `scorer/ui/fixed_points.json` R108 points are stale (owner's to re-pick; `check:photo` exit 1 for that reason only, curve 20/20 PASS, R001/R003/R004 fixed points 0.969 to 1.027).

### N10. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B causal arm below noise |
| 4 | **FAIL** | photo 1.98, tour 2.33, fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent |
| 6 | **FAIL** | desktop met in the scored run (47.79) but not in 3 of 5 same-session runs; load refused by the guard; phone not measured |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate.**

### N11. Highest-value fixes per role (ranked)

**Chief architect**
1. Check 6's desktop pass is a draw: 3 of 5 runs in one quiet session put the high tier in the slow state (1 % low about 30), only on the high tier. Rule on it now (D150 ruling 3 points at GTAO off or half-rate on the high tier as first candidate), rather than let the next scored run decide.
2. Apply D152's own exit condition: the drop is a tell at R004 and a visible fault at W04 and W08. Ask for tour views in every overhead merge.
3. Owner phone run (727 inputs since the only record); check 4's route is still with Dennis.

**Machinery / environment**
1. Remove or rethink `bg.r112_member_ends.01` (the drop); if kept for R112, it must not hang in mid-air at W04, W06 and W08.
2. Member ends and weight at R004 (two heavy dark elements where the plate has thin members).
3. Bench clutter at R110, R112, R003, R002; W10 sheet.

**Crowd builder**
1. W02: trunk bend, arms and coat still shared across the row; the bowed head into a neighbour's back at the near pair.
2. The pale near man in crossed braces seen from behind (R003, R111, R112), one cap shape and lean (R001, R108): these decide four of eight blind picks.
3. Faces (mask-like; hard face-to-collar edge), shoes, hands.

**Lighting and materials**
1. Floors at R001 and R004: dark, oil-stained, seams not bright at grazing angles (R004's second tell).
2. Haze and depth fall-off so far halls do not stay evenly lit (R004's first tell; R001 and R111 brightness).
3. The key light still uses the rotated PCF filter (D159 open item); none seen this round.

**Frontend / performance**
1. The high tier's GPU cost in the slow state (N2): measure which pass pushes it past 16.7 ms when the state is on; medium never enters it.
2. `readyMs` drift over back-to-back runs (2.9 -> 3.8 s unthrottled): find whether it is the same machine state.
3. WebGL2 medium hitches (below 45 in 2 of 5 runs).

### N12. What I did not finish or could not verify

- **Phone:** no device; not measured.
- **Cause of the slow GPU state:** counted, not attributed; macOS gives no per-process GPU time without privileges.
- **No standalone check 6 before the scored run** (round 15 had one); the four repeats after it take its place, as the brief asked.
- **D158 under a held or stalled response:** not reproduced; I tested normal fresh loads only.
- **John R room (slice 2):** not rendered this round.
- **Repeatability of my rubric:** estimated, not measured (N8).
- **R108 faces in photo mode:** the change cannot be split between D154 (re-posed men), D156 (blur after grain) and D159 (filter).
- One critic, one scale; moves of 0.08 are inside drift.
- Blindness: as in the picks file; I had read round 15's words for each render and D149 to D159's descriptions of the R004 plate.

Rough token use for this round: about 190k (Opus 5.5).
