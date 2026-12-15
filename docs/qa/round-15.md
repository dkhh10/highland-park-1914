# QA round 15: scorer output

- Commit: `4d6528199d3a6b5a53f9026b8eab51bbb1da3aba` (working tree had uncommitted changes)
- Date: 2026-12-15T19:11:13.466Z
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
| 4 | Lifelike visuals | 14.8 | FAIL | photo rubric 1.98 (8 photos), tour rubric 2.34 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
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

photo rubric 1.98 (8 photos), tour rubric 2.34 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.98 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.34 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 15; before picking had opened only renders/round-15/blind/P01..P08.png (no round-15 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the round-15 key); no tone statistics run before the picks; had read round-14.md (with its picks and per-view notes), round-14.picks.md, the round-14 critic's notes script and D137-D148 describing the renders and the R004 plate in words and figures, the render logs (path, size, sim hash), and the first 40 lines of round 14's key; picks recorded in docs/qa/round-15.picks.md and committed (4d652819) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 14's words for the renders matched several pairs. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-15/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-15/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-15/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-15/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 |
| R108 | renders/round-15/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-15/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-15/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-15/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-15/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-15/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-15/tour/W03_A_t1800_colour.png | 3840 | 2.25 |
| W04 | renders/round-15/tour/W04_A_t1800_colour.png | 3840 | 2.33 |
| W05 | renders/round-15/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-15/tour/W06_B_t1800_colour.png | 3840 | 2.58 |
| W07 | renders/round-15/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-15/tour/W08_B_t1800_colour.png | 3840 | 2.42 |
| W09 | renders/round-15/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-15/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 887a690378: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 15; before picking had opened only renders/round-15/blind/P01..P08.png (no round-15 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the round-15 key); no tone statistics run before the picks; had read round-14.md (with its picks and per-view notes), round-14.picks.md, the round-14 critic's notes script and D137-D148 describing the renders and the R004 plate in words and figures, the render logs (path, size, sim hash), and the first 40 lines of round 14's key; picks recorded in docs/qa/round-15.picks.md and committed (4d652819) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 14's words for the renders matched several pairs., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R112 | right | 0.96 | right | no |
| P02 | R003 | left | 0.94 | left | no |
| P03 | R110 | left | 0.95 | left | no |
| P04 | R004 | right | 0.9 | right | no |
| P05 | R001 | right | 0.99 | right | no |
| P06 | R111 | left | 0.96 | left | no |
| P07 | R108 | left | 0.94 | left | no |
| P08 | R002 | left | 0.9 | left | no |

Not met:

- photo rubric >= 3.5: 1.98
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.34
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `af328e34-89f9-4fa0-9fa0-8a1e7bd63140` in this invocation (commit 4d6528199d, 152 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 27 ms after the first view (first view 2914 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 1.014 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.1 s (wall): proxies max 0, held max 0 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.649; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 146; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"station","id":"magneto.B.s05"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 91.9 % / 61.9 %; operations completed 26 / 27; real click on a man selects a worker: w3; worker inspector |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29017300: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29149700: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29017300: report window 28800000-29017300, units 8 (headless seed 1: 8 since the origin, 1074 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58437" ms left after the play check; resolved  |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 3 of 3401, max frame 116.70 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

2 of 6 budgets met; desktop met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `4bc5301e-8d0f-400d-8da6-0309730a62da`, idle: peak competing load 1.03 cores, mean 0.46 (threshold 4 cores in any 5 s interval, 34 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 56837472 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 99 %, mean 87.9 % over 34 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: Brave Browser (up to 0.12 cores, 19 interval(s)), ghostty (up to 0.10 cores, 34 interval(s)), WindowServer (up to 0.09 cores, 34 interval(s)), runningboardd (up to 0.08 cores, 34 interval(s)), loginwindow (up to 0.07 cores, 4 interval(s)), Brave Browser He (up to 0.05 cores, 4 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1197 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | yes | 47.75 fps | mean of the slowest 1 % of 1197 frames; 99th-percentile figure 59.52 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | not measured | 3.14 s | max(ready 3137, first frame 3142, world built 771) ms; 10217104 bytes before the view, minimum wire time 1635 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted |
| total download streamed progressively | NO | 33088318 bytes after the first view | 10217104 bytes before the first view, 43305422 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 718 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 718 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 718 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1197 | 59.88 | 47.75 | 59.52 | 33.40 | 527 | 1118097 |
| webgpu medium | 60x | 1201 | 59.88 | 59.52 | 59.52 | 16.80 | 511 | 1000881 |
| webgpu low | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 193 | 563495 |
| webgl2 medium | 60x | 1198 | 59.88 | 51.11 | 59.52 | 33.40 | 512 | 1001425 |
| webgpu high | 1000x | 599 | 59.88 | 44.84 | 59.52 | 33.30 | 523 | 1127639 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1197 | 3 | 33.3 / 33.4 / 33.4 | 22 / 27 / 31 | 383 / 458 / 533 | 0 | 0 | 475, 497, 528 |
| webgpu medium | 60x | 1201 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgpu low | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgl2 medium | 60x | 1198 | 2 | 33.4 / 33.4 / 33.4 | 2 / 2 / 2 | 50 / 50 / 50 | 0 | 0 | 412, 414 |
| webgpu high | 1000x | 599 | 2 | 33.3 / 33.3 / 33.3 | 38 / 38 / 38 | 650 / 650 / 650 | 0 | 0 | 477, 515 |

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (121 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S336, S337, S338, S343, S346: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6448 numbers in world/layout/*.json: sourced 856 (13.3 %), estimate 5592 (86.7 %; 1604 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 86.7 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 499 files; 0 allowlisted hits)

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
| background_se.json | 1604 | 0 | 1604 (1604) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| chassis_B.json | 70 | 42 | 28 (0) | 0 (0) | 60.0 % | 40.0 % | 0.0 % | 40.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 11 | 0 | 11 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 401 | 211 | 190 (0) | 0 (0) | 52.6 % | 47.4 % | 0.0 % | 47.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 538 | 417 | 121 (0) | 0 (0) | 77.5 % | 22.5 % | 0.0 % | 22.5 % |
| **all** | 6448 | 856 | 5592 (1604) | 0 (0) | 13.3 % | 86.7 % | 0.0 % | 86.7 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.98
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.34
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: load.first (first interactive view <= 8 s at 50 Mbit/s) not met: 3.14 s; max(ready 3137, first frame 3142, world built 771) ms; 10217104 bytes before the view, minimum wire time 1635 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted
- Check 6: load.progressive (total download streamed progressively) not met: 33088318 bytes after the first view; 10217104 bytes before the first view, 43305422 by the end of the progressive load
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 718 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 718 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-15. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md`, and I did not open the July 1914 magneto photographs. No web request, no download, no Blender. All scored renders are of `887a6903` (head of `main` at the start, clean tree; sidecars `treeClean: true`). The scorer header names `4d652819`, my commit of the picks file (docs only); "uncommitted changes" there are my untracked round-15 inputs (visual file, blind key, standalone raw files, renders).

**Machine.** On mains throughout: `pmset -g batt` read "AC Power, 100 %, charged" at 18:48 UTC (start), 18:52 UTC (before the standalone check 6 run), 18:55 UTC (after it), 19:04 UTC (before the scored run) and 19:11 UTC (after it). Quiet: load average 2.0 to 3.9; before the scored run the busiest outside processes were Spotlight indexers (`mdworker_shared`, about 0.2 cores each). Nothing else of the project ran: only the owner's Vite server on 5391 (pid 78694) and the node listener on 7265 (pid 20939), neither mine, neither touched. No Blender. One job at a time.

Method, as in round 14:
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu), the ten waypoints (colour, 3840 px), the critic-only colour R001, R004, R108 and the two close poses of rounds 11 to 14 (`npm run render`), without opening any image. Sim state hashes equal round 14's (64cb68d15d545507 State A, f28918d7f25d02ad State B; no `sim/` or `scorer/` change since round 14).
2. `npm run blind:pairs -- --round 15 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-15/blind/P01..P08.png`, wrote and committed `docs/qa/round-15.picks.md` (4d652819) before opening anything else.
3. `npm run check:perf -- --round 15 --json docs/qa/round-15.perf.standalone.raw.json`, then `npm run check:ui -- --round 15 --skip-build --json docs/qa/round-15.ui.standalone.json`, then `npm run check:photo -- --skip-build`.
4. Scored the matched views on sheets of plate crop | round-14 render | round-15 render, and the tour on round-14 PNG (still on disk) | round-15 render (scratch in `build/qa15/`, not committed; plates are reference only). Pixel-difference grids r14 -> r15 per view to find what moved before judging it by eye.
5. `scorer/ui/tone_stats.ts` on the round-15 renders (`renders/round-15/critic/tone_stats_round15.json`, `tone_r14_r15.txt`).
6. Wrote `round-15.visual.json`, ran `npm run score -- --round` (exit 0, 19:04 to 19:11 UTC), read the key only through the scorer's table.
7. After the scored run: first-view captures with round 14's own script (copied to `build/qa15/firstview.ts`, five loads, shots at 0, 0.7, 1.0, 1.3, 2.5 and 5 s after the first view; `renders/round-15/critic/firstview/`).

**One disclosure on blindness.** While finding round 14's file layout I printed the first 40 lines of `docs/qa/round-14.blindkey.json` (round 14's key). Round 15's pairs are drawn afresh (crypto RNG, new side and order), so it tells nothing about them; it is stated in the picks file.

### N1. Rounds 13, 14 and 15, as measured

| Check | R13 (scored) | R14 (scored) | R15 (scored) | Change R14 -> R15 |
|---|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 PASS | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no `sim/` change; CAL-08 still NOT CONVERGED, all three fitted values on their bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32, eleventh round |
| 4 Visuals | 14.5 (photo 1.97, tour 2.31, fool 0 of 8) | 14.6 (photo 1.95, tour 2.34, fool 0 of 8) | **14.8** (photo 1.98, tour 2.34, fool 0 of 8) | +0.17; photo +0.03, tour 0.00 |
| 5 Interaction | 100, not excellent | 100, not excellent; 3 of 3387 > 100 ms | **100, not excellent; 3 of 3401 > 100 ms, max 116.7 ms; 0 excluding loads** | 0 |
| 6 Performance | 0.0 (battery) | 33.3 (2 of 6) | **33.3 (2 of 6)** | 0 |
| 7 Sourcing | 100 | 100 | **100**; leakage 0 in 499 files | 0 |
| **Overall (builders)** | **66.1** | **71.7** (71.66) | **71.7** (71.69) | **+0.03** |

**The build is flat.** Overall moved by 0.03 points, all of it check 4's +0.17. No check changed its pass state.

### N2. Check 6: 2 of 6 (33.3), on mains

- Power: AC, 100 %, charged, before and after both check 6 runs.
- **Scored run: `trustworthy` false; `machineLoad.busy` false; peak competing load 1.03 cores, mean 0.46 (34 samples).** `trustworthy` is false only because the load guard refused the throttled load as "not physically consistent" (it compares wire time with `worldBuiltMs` 0.77 s, not `ready` 3.14 s). Standalone run: `trustworthy` false, `busy` false, peak 1.72, mean 0.56.
- Desktop, scored: webgpu high **59.88 fps median (counted as 60 by the 60 Hz cap rule), 1 % low 47.75 fps** (round 14: 47.79): three 33 ms frames, now bunched at frames 475, 497 and 528 (round 14: 507, 925, 942). **Not a budget, but worse than round 14: webgl2 medium 1 % low 59.52 -> 51.11 (two 33 ms frames), webgpu high at 1000x 51.15 -> 44.84, below 45 on that run.** The standalone run read 59.9 / 59.5 on every run, so these hitches come and go between runs on the same build; one more argument for the quiet A/B D141 ruled.
- **First view, scored: 3.14 s (ready 3,137 ms) at 50 Mbit/s with 10,217,104 bytes before it**, refused by the guard as in rounds 12 to 14. **Bytes before the view +219,208 (+2.2 %) against round 14**, by request: `prop.bg.rack_flywheel_fill.glb` +107,101, `mach.bg.pipe_lattice.glb` +47,199, `mach.bg.pipe_column.glb` +30,195, `prop.rack.magneto_finished.glb` +14,472, `mach.bg.pipe_drop.glb` +14,143, `mach.bg.pipe_6in_r112.glb` +11,379, `index.js` +8,830, `shop_se.bg.lm.webp` +5,944, retired `mach.bg.duct_ns.glb` -20,055. **D140 recorded the R004 work as "about +15 kB before the first view (computed, not measured)"; measured, its five assets (flywheel fill, pipe lattice, column pipe, drops, rack end frames) add 213,110 B. D148 says the bg atlas +5,944 B "streams after the first view"; the scorer's request list has `shop_se.bg.lm.webp` (2.88 MB) among the requests before the world was built.**
- Bytes after the view 33,088,318 (round 14: 33,116,829), 43,305,422 by the end. Bundle 56,620,975 -> 56,837,472 (+216 kB).
- Phone: **not measured; no phone device available to me.** The only record is now 718 build inputs old.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R15 | R14 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | **2** | 1.5 | 1.5 | 2 | 3 | 2.00 | 1.92 | **+0.08** | floor blotches right of the trough gone (`R001_floor_r14_r15.jpg`) |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 0.9 % of pixels, top edge |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.92 | 0 | 0.01 % of pixels |
| R004 | 2 | 2 | 2 | 1.5 | **2.5** | 3 | 2.17 | 2.08 | **+0.08** | tall pale flywheel stacks as in the plate; duct and pulley gone; new member a heavy dark beam ending in mid-air (`R004_overhead_r14_r15.jpg`) |
| R108 | 2 | 1.5 | 2 | **2** | 2 | 3 | 2.08 | 2.00 | **+0.08** | the stare at the lens and the stacked caps gone; exposed faces smooth and mask-like (`R108_near_r14_r15.jpg`, `R108_faces_colour_r14_r15.jpg`) |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | two hair specks remain; top third brighter (1.57 -> 1.66 of the plate) |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.92 | 0 | tilted duct -> level band on the post; two hair specks remain (`R112_head_r14_r15.jpg`) |
| W01 | 2.5 | 2 | 2 | 2 | 3 | 3 | 2.42 | 2.42 | 0 | |
| W02 | 2.5 | 2 | 2 | **1.5** | 2 | 3 | 2.17 | 2.25 | **-0.08** | **two stances: the near four men in one straight-legged stoop, heads hanging; back men one upright pose** (`W02_row_r14_r15.jpg`) |
| W03 | 2 | 2 | 2 | 1.5 | 3 | 3 | 2.25 | 2.25 | 0 | rag soiled, no longer the brightest object; row more regular |
| W04 | 2.5 | 2.5 | 2.5 | 1.5 | 2 | 3 | 2.33 | 2.33 | 0 | coats still one mass; pipe lattice at top right |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | back row on the work, one still towards the lens |
| W06 | 2.5 | 2.5 | 2.5 | 2 | **3** | 3 | 2.58 | 2.50 | **+0.08** | racks packed with stacks, pipes overhead; the member still ends square in mid-air (`W06_member_r14_r15.jpg`) |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | |
| W08 | 2.5 | 2.5 | 2.5 | 1.5 | 2.5 | 3 | 2.42 | 2.42 | 0 | stacks fuller; identical regular cylinders |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | sheet unchanged, still mottled |

Photo mean **1.98** (1.95), tour **2.34** (2.34). Four views up, one down, each 0.08 and each tied to a named, visible change. As in round 14 I moved a score only where a named fault was gone or a new one appeared.

**Tone against the plates** (same measure as rounds 09 to 14): **mean |log2(render/plate)| whole frame 0.350 -> 0.364, top third 0.287 -> 0.302: slightly further from the plates.** R004 frame 1.00 -> 0.95, top 0.92 -> 0.88 (darker after the duct swap and the bake, D148); R111 top 1.57 -> 1.66 and R112 top 1.08 -> 1.15 (brighter after the duct left the frame); R001 bottom third 3.88, unchanged for four rounds.

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %. Mean confidence 0.943** (round 14: 0.94). Per plate, round 14 -> 15: R001 0.99 -> 0.99, R002 0.90 -> 0.90, R003 0.93 -> 0.94, **R004 0.90 -> 0.90**, R108 0.93 -> 0.94, R110 0.96 -> 0.95, R111 0.96 -> 0.96, R112 0.96 -> 0.96. Least certain: P04 (R004) and P08 (R002), both 0.90. **R004, the target plate, did not move.** Its denser overhead and pale stacks were the first thing I noticed in the render half and made it look busier, but the floor seams and the row of lamps settled it before anything else (N7). The other picks were decided as in round 14: the pale near man in crossed braces from behind (P01 R112, P06 R111), identical braces in a row (P02 R003), one cap shape and smooth faces (P05 R001, P07 R108), tidy benches (P03 R110, P08 R002). The words in round 14's notes matched these again; with renders this stable a critic who reads the last round cannot be fully blind (stated in the picks file).

### N5. Everything that is worse than round 14

- **W02 people (2 -> 1.5).** The round-14 gain is given back: rows of two alternating stances (D143) put the near four men into one straight-legged stoop with heads hanging, and the men further left into one upright pose. A dark coat now shows through the man in the white shirt. D143 recorded "five stances to two" as a cost; at W02 it reads as one.
- **High-tier and WebGL2 hitches in the scored run** (N2): webgl2 medium 1 % low 59.5 -> 51.1, webgpu high 1000x 51.2 -> 44.8. No budget lost; not seen in the standalone run.
- **Bytes before the first view +219 kB**, about 14 times the figure D140 recorded for its part; the bg lightmap is before the first view, against D148's wording.
- **Tone** 0.350 -> 0.364 (frame), 0.287 -> 0.302 (top).
- **R108 faces:** the stare is gone, but the faces now shown are smooth, mask-like and evenly lit; in colour the near man's face carries a regular screen-door dot pattern (also on coats, and present in round 14 on coats). It is not visible in the 1914 mode at plate size. Did not lower the score; it limits what this view can gain.
- **The new 6 in member** ends square in mid-air at W06 and at R004 (the 14 in duct did the same); at R004 it reads as a heavy dark beam across the top left.
- **Unchanged:** check 1 at neutral pace (60.4 / 0.0); check 3's State B arm (eleventh round); R001's lower third; fool rate (0 for eight rounds); hair specks; W10 sheet.

**Gains:**
- R001 floor blotches gone (D139): materials back to round 13.
- R108: stare at the lens and stacked caps gone (D143, D147): people back to round 13.
- R004 and W06 racks: the plate's wall of pale flywheel stacks is now there; the 33 px duct and the corner pulley are gone.
- W03 rag soiled; no longer the brightest object.
- First-view swap (N6 g): no stipple cloud and no pose jump.

### N6. The change list, judged by eye

(a) **R001 floor blotches removed (wet roughness): true.** The row of pale, square-edged patches right of the trough is gone; plain dark planks (`R001_floor_r14_r15.jpg`). The lower third still reads 3.88 x the plate's median.

(b) **Rag soiled: true.** Grey-beige, still the palest cloth at W03 but not the brightest object; at R108 the pale slab at the right edge is gone.

(c) **R004 dressed with flywheel stacks, pipes, belt: true, and the largest single gain this round** (props 2 -> 2.5). The stacks read as the plate's pale stacked wall. The pipe lattice is faint at R004 and plain at W04 and W06 (vertical drops from the roof). The belt reaches the overhead. Against it: the plate shows a dark, shallow, closed space and the render an open, bright, deep hall (N7).

(d) **14 in duct replaced by a 6 in member on a diagonal; two pulleys removed: true.** R004: the heavy horizontal band and the pulley disc at the top centre are gone; the member reads as a dark beam about 15 px thick on a diagonal from top left, ending in mid-air at a hanger near the lamps (`R004_overhead_r14_r15.jpg`); the plate's members are thin (5 to 9 px, D146). **Thicker than its plate, as the builders say.** R112: a level band ending on the post, **thinner and darker than the plate's pale flash-lit band, as the builders say.** W06: thinner than the duct but still a floating dark beam with a square end (`W06_member_r14_r15.jpg`).

(e) **First-view stand-in to real man is now a dissolve: true, and better** (`renders/round-15/critic/firstview/`, five loads). Counts: at the first view 14 stand-ins and 0 held in every load; at 50 Mbit/s the swap starts at about 1.0 s, 7 stand-ins remain at 2.5 s, 0 at 5 s; unthrottled 0 by 1.0 s. By eye (gpu50a, 0 / 1.0 / 1.3 / 2.5 / 5 s): the figure stays solid throughout; at 1.0 to 1.3 s a fine dot texture shows on the shirt and legs for a few tenths of a second; the real man stands where the stand-in stood, a little more upright; no stipple cloud and no step to the side as in round 14. At 2.5 s a second man further back is mid-dissolve and reads as a ghost with dotted legs. A gain over round 14's worst moment. The building was present at the first view in all five loads (quiet machine; D141's WebGL2 case was under load and I did not reproduce load).

(f) **Brace men look at the fastener; rows alternate two stances; faces held at most 40 degrees down:** at R108, **true**: heads on the work, no stare, more face visible, and, as D147 warned, the faces are the weakest part (smooth, mask-like). At W02, **the two-stance rows are a visible regression** (N5). At W05 the back row looks at the work; one man still looks towards the lens. At R001 the front men's faces are lifted and smooth; the plate's faces are down and shadowed.

(g) **Background re-bake: true and quiet.** Fixed points at R001, R003 and R004 within 0.97 to 1.03 (`check:photo`); R004 a little darker overall (tone frame 0.95 of the plate). I saw no bake fault in the eight views.

**Known open faults, checked:** two hair specks under the cap at R111 and R112: **still there**, unchanged (`R112_head_r14_r15.jpg`). R004 member thicker than the plate's: **yes**. R112 band thinner and darker than the plate's: **yes**. W10 sheet: **unchanged, mottled**. John R column blotches: **not re-rendered this round** (no slice 2 views; no change to that room's bake since round 14). Edge wear: **not visible** at W06 or W08; the stands read as plain new paint.

`check:photo` (run by me, `build/qa15/check_photo.log`): curve 20/20 PASS on webgpu; fixed points R001 (4), R003 (8), R004 (5) all within tolerance; **R108 FAIL, stale reference** (camera file hash 40aaf32bd656 against 18e2228df035 at the pick), the known item for the owner to re-pick. Exit 1 because of R108 only.

### N7. Where check 4's points go, ranked

Check 4 = mean(R, F) = mean(29.5, 0) = 14.8. R = 100 x (rubric 2.18 - 1) / 4 over all 18 images. Cost = what raising that dimension to 3.5 everywhere would add to check 4.

| Rank | Cause | Measured | What it costs check 4 (points of 100) |
|---|---|---|---|
| 1 | **Fool rate 0 %** (8 of 8, mean confidence 0.94, eighth round at 0) | F = 0 | up to 50 (10 % fool rate = F 25 = +12.5) |
| 2 | **People** (photo 1.63, tour 1.70): one cap shape and lean down the R001/R003 rows, pale near men in crossed braces from behind (R111, R112, R003), men in and over each other (R108, W02, W04), W02 back to one stoop, smooth mask faces now more exposed, socks for shoes, talon hands | mean 1.67 | 3.8 |
| 3 | **Materials** (photo 1.63, tour 2.15): clean, evenly lit plank floors with bright seams where the plates are dark and seamless (R001 lower third 3.9 x the plate, R004), new-looking paint, no edge wear | mean 1.92 | 3.3 |
| 4 | **Lighting** (photo 1.81, tour 2.30): R001 and R111 too bright; open, evenly lit deep vistas where the plates are murky; no haze | mean 2.08 | 3.0 |
| 5 | **Geometry** (photo 1.88, tour 2.45): regular, empty roof grid; floating members; R004's deep open aisle against the plate's closed shallow space | mean 2.19 | 2.7 |
| 6 | **Props** (photo 1.94, tour 2.45): tidy, sparse benches against the plates' tangles (R110, R112, R003, R002); R004 now closer | mean 2.22 | 2.7 |
| 7 | Period | 3.00 | 1.0 |
| - | 8 of 20 reference photos | gate, not score | blocks a pass whatever the score |

### N8. R004, the target plate: the three tells most likely to decide a blind pick against the render

Seen at the blind pair before I knew which was which, and confirmed on the plate beside the render (`build/qa15/R004_plate_vs_r15.jpg`, scratch):
1. **Depth and light of the vista.** The render looks down a long, open, evenly lit hall with a regular row of identical bright domed lamps running to a vanishing point; the plate is a shallow, closed, dark space with a pale panel at the back and no lamp row. This is what I saw first and what decided P04.
2. **The floor.** The render's floor is planks with bright, regular seams converging in perfect perspective, evenly lit to the far end; the plate's floor is dark and seamless, with a few scraps of paper on it.
3. **The men.** The render shows crisp, separated men in white shirts and dark vests, each standing alone at the line; the plate shows one tight, dark, motion-blurred group in coats with no clean silhouette.
Next after these: the overhead member reads as a heavy dark beam where the plate has thin members, and every post and edge is sharp where the plate is soft.
The stacks, the overhead lattice and the belt (this round's work) are now in the render's favour; none of the three tells above was touched by this round's passes, and D138 ruling 3 keeps floor, left side and light off-limits as a fit to the plate. **With those rulings, I do not expect R004 to fool a strict viewer.**

### N9. Did check 4 move? Repeatability

Check 4 over four rounds: **14.35 (round 12), 14.47 (13), 14.58 (14), 14.76 (15)**; fool rate 0 of 8 in all four; mean confidence 0.94 in rounds 13 to 15.
- **One rubric half-step** on one criterion of one image moves check 4 by 0.06 points (0.5 / 6 / 18 / 4 x 100 / 2). This round's +0.17 is five half-steps up and two down (net three), each tied to a named change I could point at in a crop.
- **Repeatability: not measured** (I did not re-score the same images blind). My estimate, from four rounds by the same critic on images that did not change: about +-3 half-steps between two readings of the same build, i.e. **+-0.2 points of check 4**. Views that are pixel-identical are held by construction, which is anchoring, not evidence of repeatability. The blind confidences repeat to +-0.01 per plate between rounds 14 and 15.
- **Verdict: check 4 is flat** within that repeatability: +0.17 this round, +0.4 over rounds 12 to 15. The rubric gains this round are real, but small and offset by W02; the fool rate, half the score, has not moved in eight rounds. **D137's condition is met: 0 of 8 fooled and check 4 under 16.**

### N10. Guardrails and scorer coverage

1. **Leakage: clean as far as I can check.** The scorer scanned 499 files with 0 hits. No `sim/` or `scorer/` file changed since round 14 (`git diff d0f95f8d..HEAD`). I grepped every line added under `world/`, `ui/` and `assets/` (text files) since round 14 for the magneto targets and the public chassis figures 728, 748, 1212: no hit. Not a slice 2 leakage check; only the judge can do that.
2. **Tuned inputs:** no input tuned to a KPI. On the visual side: the R004 work order (D138, D140) builds content read off the target plate, marked estimate, and D138 ruling 3 keeps floor, left side and light from being fitted to it; I found nothing that breaks that ruling. The member's 6 in diameter is a reasoned estimate at the low end of R112's range (D145), not a measurement, and is visibly too heavy at R004. Recorded, not a guardrail finding.
3. **Unsourced, outside check 7's reach (unchanged):** check 7 does not count `world/materials/` or `world/lighting/`; `maxRatio = 10` (D115) still has no `docs/sources.md` entry.
4. **Recorded figures that do not match measurement:** D140's "+15 kB before the first view" (measured +213 kB for those five assets) and D148's "bg atlas streams after the first view" (the scorer's request list has it before the world is built). Neither changes a score; both are the kind of claim a merge rests on.
5. **Scorer readings (unchanged):** the load guard compares wire time with `worldBuiltMs` (0.77 s), not `ready` (3.14 s); by `ready` the load is physical and inside 8 s. Check 6's trust rule ignores power source. `scorer/ui/fixed_points.json` R108 points are stale (owner's to re-pick).

### N11. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B causal arm below noise |
| 4 | **FAIL** | photo 1.98, tour 2.34, fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent (3 frames over 100 ms, all in loads) |
| 6 | **FAIL** | desktop met (1 % low 47.75, thin); load refused by the guard; phone not measured |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate.**

### N12. Highest-value fixes per role (ranked)

**Chief architect**
1. D137's condition is met (0 of 8, check 4 14.8 < 16): take check 4's route to Dennis now, with N7 to N9. The cheap passes have moved the rubric by 0.4 points in four rounds and the fool rate not at all.
2. Owner phone run on this build (718 inputs since the only record); without it check 6 cannot pass.
3. Correct the record in D140 (+15 kB) and D148 (bg atlas before the first view) from the measured request list; ask for byte figures from the scorer's list, not computed.

**Crowd builder**
1. W02: undo the one-stoop row (two stances read as one at tour distance) without bringing back the R108 overlap; measure at W02, R108 and W05 together.
2. The near men that decide the blind picks: the pale man in crossed braces seen from behind (R111, R112, R003), one cap shape and lean (R001, R108). Faces: now visible, they need shadow and texture, not more exposure.
3. Hair specks (fourth round); shoes; hands.

**Lighting and materials**
1. Floors at R001 and R004: dark, oil-stained, seams that do not read as bright lines at grazing angles (the second R004 tell; ruled as content, not a fit).
2. Haze and depth fall-off so far halls do not stay evenly lit (the first R004 tell, and R001/R111 brightness).
3. Edge wear visible at tour distance; screen-door dot pattern on R108 faces in colour (find its source).

**Machinery / environment**
1. The member's ends: both float square in mid-air at W06 and R004; and its weight at R004.
2. Bench clutter at R110, R112, R003, R002 (props 1.5 to 2).
3. W10 sheet; John R columns.

**Frontend / performance**
1. Hitches came back in the scored run on WebGL2 medium and webgpu high at 1000x (N2); the quiet A/B of D141.
2. Before-the-view bytes: +219 kB this round; move the flywheel fill and the pipe lattice after the first view if they are not in the opening frame.
3. The second man's mid-dissolve ghost at 2.5 s (minor).

### N13. What I did not finish or could not verify

- **Phone:** no device; not measured.
- **John R room (slice 2):** not rendered this round; column blotches not re-checked.
- **Repeatability of my rubric:** estimated, not measured (N9).
- **First view under load** (D141's WebGL2 no-building case): not reproduced; I ran on a quiet machine only.
- **Men through men:** judged by eye at the cameras I opened; I ran no penetration measure and did not check D147's figures.
- **The dot pattern on R108 faces:** seen in colour only; its cause not found.
- One critic, one scale; moves of 0.08 are inside drift.
- Blindness: as in the picks file; I had read round 14's words for each render and D138's description of the R004 plate.

Rough token use for this round: about 200k (Opus 5.5).
