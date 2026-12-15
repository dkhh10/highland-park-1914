# QA round 13: scorer output

- Commit: `0bc24a3a17b0060920e28bc70ffe4914f5ffcfc6` (working tree had uncommitted changes)
- Date: 2026-12-15T10:24:43.528Z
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
| 4 | Lifelike visuals | 14.5 | FAIL | photo rubric 1.97 (8 photos), tour rubric 2.31 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 0.0 | FAIL | 0 of 6 budgets met; desktop NOT met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **66.1** | |  |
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

photo rubric 1.97 (8 photos), tour rubric 2.31 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.97 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.31 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 13; before picking had opened only renders/round-13/blind/P01..P08.png (no round-13 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the key); no tone statistics run before the picks; had read round-12.md (with its picks and per-view notes), round-12.picks.md, round-12.visual.json and D120-D129 describing the renders in words and figures, and the render sidecars (JSON, not images); picks recorded in docs/qa/round-13.picks.md and committed (0bc24a3) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. P07 leaned on round 12's words for the R002 pair. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-13/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-13/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-13/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-13/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R108 | renders/round-13/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-13/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-13/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-13/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-13/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-13/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-13/tour/W03_A_t1800_colour.png | 3840 | 2.17 |
| W04 | renders/round-13/tour/W04_A_t1800_colour.png | 3840 | 2.33 |
| W05 | renders/round-13/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-13/tour/W06_B_t1800_colour.png | 3840 | 2.42 |
| W07 | renders/round-13/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-13/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-13/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-13/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 6789d9f872: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 13; before picking had opened only renders/round-13/blind/P01..P08.png (no round-13 or earlier render, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, not the key); no tone statistics run before the picks; had read round-12.md (with its picks and per-view notes), round-12.picks.md, round-12.visual.json and D120-D129 describing the renders in words and figures, and the render sidecars (JSON, not images); picks recorded in docs/qa/round-13.picks.md and committed (0bc24a3) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. P07 leaned on round 12's words for the R002 pair., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R003 | left | 0.94 | left | no |
| P02 | R108 | left | 0.96 | left | no |
| P03 | R111 | left | 0.96 | left | no |
| P04 | R112 | right | 0.96 | right | no |
| P05 | R004 | right | 0.9 | right | no |
| P06 | R001 | right | 0.99 | right | no |
| P07 | R002 | right | 0.85 | right | no |
| P08 | R110 | left | 0.97 | left | no |

Not met:

- photo rubric >= 3.5: 1.97
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.31
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `6df3c139-f77e-4e04-a1d6-55ce4432d878` in this invocation (commit 0bc24a3a17, 164 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 16 ms after the first view (first view 4122 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 0.997 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 61 samples over 61.0 s (wall): proxies max 0, held max 14 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels an |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.644; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 148; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.3 % / 63.1 %; operations completed 26 / 28; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29066600: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29166200: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29066600: report window 28800000-29066600, units 10 (headless seed 1: 10 since the origin, 1076 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58465" ms left after the play check; resolve |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 3 of 1945, max frame 133.30 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

0 of 6 budgets met; desktop NOT met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `e6ed579a-b0c1-4a45-bfb0-b2b5704b281b`, idle: peak competing load 2.12 cores, mean 1.22 (threshold 4 cores in any 5 s interval, 37 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 54493578 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 79 %, mean 72.4 % over 37 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: WindowServer (up to 0.52 cores, 37 interval(s)), Brave Browser (up to 0.23 cores, 25 interval(s)), WhatsApp (up to 0.19 cores, 32 interval(s)), Brave Browser He (up to 0.13 cores, 37 interval(s)), ghostty (up to 0.05 cores, 37 interval(s)), MenuBarAgent (up to 0.05 cores, 3 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | NO | 30.03 fps | 600 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x |
| desktop 1 % low >= 45 fps | NO | 29.88 fps | mean of the slowest 1 % of 600 frames; 99th-percentile figure 29.94 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | not measured | 3.97 s | max(ready 3955, first frame 3968, world built 694) ms; 9990181 bytes before the view, minimum wire time 1598 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted |
| total download streamed progressively | NO | 31184686 bytes after the first view | 9990181 bytes before the first view, 41174867 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 699 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 699 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 699 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 600 | 30.03 | 29.88 | 29.94 | 33.50 | 515 | 1115593 |
| webgpu medium | 60x | 601 | 30.03 | 29.91 | 29.94 | 33.50 | 503 | 999365 |
| webgpu low | 60x | 600 | 30.03 | 29.88 | 29.94 | 33.50 | 192 | 571521 |
| webgl2 medium | 60x | 600 | 30.03 | 29.88 | 29.94 | 33.50 | 504 | 1000021 |
| webgpu high | 1000x | 300 | 30.03 | 29.88 | 29.94 | 33.50 | 526 | 1118416 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 600 | 600 | 33.2 / 33.3 / 33.5 | 1 / 1 / 1 | 33 / 33 / 34 | 0 | 0 | 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, ... |
| webgpu medium | 60x | 601 | 601 | 33.2 / 33.3 / 33.5 | 1 / 1 / 1 | 33 / 33 / 34 | 0 | 0 | 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, ... |
| webgpu low | 60x | 600 | 600 | 33.2 / 33.3 / 33.5 | 1 / 1 / 1 | 33 / 33 / 34 | 0 | 0 | 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, ... |
| webgl2 medium | 60x | 600 | 600 | 33.2 / 33.3 / 33.5 | 1 / 1 / 1 | 33 / 33 / 34 | 0 | 0 | 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, ... |
| webgpu high | 1000x | 300 | 300 | 33.2 / 33.3 / 33.5 | 1 / 1 / 1 | 33 / 33 / 34 | 0 | 0 | 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, ... |

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (121 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S336, S337, S338, S343, S346: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6407 numbers in world/layout/*.json: sourced 851 (13.3 %), estimate 5556 (86.7 %; 1572 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 86.7 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 488 files; 0 allowlisted hits)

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
| magneto_A.json | 401 | 211 | 190 (0) | 0 (0) | 52.6 % | 47.4 % | 0.0 % | 47.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 529 | 412 | 117 (0) | 0 (0) | 77.9 % | 22.1 % | 0.0 % | 22.1 % |
| **all** | 6407 | 851 | 5556 (1572) | 0 (0) | 13.3 % | 86.7 % | 0.0 % | 86.7 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.97
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.31
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: desktop.median (desktop median >= 60 fps (1440p)) not met: 30.03 fps; 600 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: desktop.low1 (desktop 1 % low >= 45 fps) not met: 29.88 fps; mean of the slowest 1 % of 600 frames; 99th-percentile figure 29.94 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: load.first (first interactive view <= 8 s at 50 Mbit/s) not met: 3.97 s; max(ready 3955, first frame 3968, world built 694) ms; 9990181 bytes before the view, minimum wire time 1598 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted
- Check 6: load.progressive (total download streamed progressively) not met: 31184686 bytes after the first view; 9990181 bytes before the first view, 41174867 by the end of the progressive load
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 699 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 699 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-15. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md`, and I did not open the July 1914 magneto photographs. No web request, no download, no Blender. All scored renders are of `6789d9f` (head of `main` at the start, clean tree; sidecars `treeClean: true`). The scorer header names `0bc24a3`, my commit of the picks file (docs only); "uncommitted changes" there are my untracked round-13 inputs (visual file, blind key, standalone raw files, renders).

**Machine.** Not quiet, and not mine to quiet. Before rendering (10:04 UTC): load average 7.4 to 12.6; Brave helpers 50 % + 20 % + 15 %, WindowServer 46 %, coreaudiod 14 %, ghostty 11 %. Before the standalone perf run: PerfPowerServices 123 %, Brave 73 %. Nothing else of the project ran: only the owner's Vite server on 5391 (pid 78694, `vite --config ui/vite.config.ts --port 5391`, idle), no Blender, no other headless Chrome. **After the scorer I found the Mac on battery at 15 %, discharging, about 30 min left (`pmset -g batt`), display sleep 2 min, a display off/on at 10:20:36 UTC during the scored run.** See N2.

Method, as in round 12:
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu), the ten waypoints (colour, 3840 px) and the critic-only colour R001, R004, R108 and the two close poses of rounds 11 and 12 (`npm run render`), without opening any image. Sim state hashes equal round 12's (sim unchanged).
2. `npm run blind:pairs -- --round 13 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-13/blind/P01..P08.png`, wrote and committed `docs/qa/round-13.picks.md` (0bc24a3) before opening anything else.
3. `npm run check:perf -- --round 13 --json docs/qa/round-13.perf.standalone.raw.json`, then `npm run check:ui -- --round 13 --skip-build --json docs/qa/round-13.ui.standalone.json`.
4. Scored the matched views on sheets of plate crop | round-12 render | round-13 render, and the tour on round-12 half JPEG | round-13 render (scratchpad, not in the repo; plates are reference only). This is the first round that could compare the tour image by image (round 12 committed its half JPEGs).
5. `scorer/ui/tone_stats.ts` on the round-13 renders (`renders/round-13/critic/tone_stats_round13.json`, `tone_r12_r13.txt`).
6. Wrote `round-13.visual.json`, ran `npm run score -- --round` (exit 0, 453 s), read the key only through the scorer's table.
7. Not done this round: the unscored slice 2 views of round 12 N6 (no slice 2 geometry changed; skipped because of the battery, see N10).

### N1. Round 12 against round 13, as measured

| Check | R12 (scored) | R13 (scored) | Change |
|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no `sim/` change since round 12; CAL-08 still NOT CONVERGED, all three on bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0, would fail | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32, ninth round |
| 4 Visuals | 14.4 (photo 1.97, tour 2.29, fool 0 of 8) | **14.5** (photo 1.97, tour 2.31, fool 0 of 8) | +0.1 |
| 5 Interaction | 100, not excellent; 6 of 3358 > 100 ms, max 133.3 ms | **100, not excellent; 3 of 1945 > 100 ms, max 133.3 ms** (last 600) | 0; standalone 13/13, 4 of 1954 incl. loads, **0 excluding loads** |
| 6 Performance | 33.3 (2 of 6) | **0.0 (0 of 6)** | **-33.3: both desktop budgets now fail at a flat 30 fps (N2)** |
| 7 Sourcing | 100 | **100** | 0; leakage 0 in 488 files (481) |
| **Overall (builders)** | **71.6** | **66.1** | **-5.5; all of it check 6** |

**The overall fell by 5.5 points to 66.1, and all of the fall is check 6.** Check 4 rose by 0.1 (tour only); the photo rubric and the fool rate did not move.

### N2. Check 6: 0 of 6 (REGRESSION, 33.3 -> 0.0); read it with the machine state

Flags, as asked:
- **Scored run: not flagged busy.** Peak competing load 2.12 cores, mean 1.22 (threshold 4, 37 samples). Top competing: duetexpertd 0.91 cores, WindowServer 0.52, ServiceExtension 0.42, Brave renderer 0.34, Brave 0.23, WhatsApp 0.19. Its `trustworthy` is false, but only because of the load guard below, not because of competing load.
- **Standalone run: flagged busy.** Peak 9.11 cores, mean 3.15. Top competing: Notes 2.43 cores, Brave renderer 2.13, node 0.91 (not mine: my only node processes were inside the run's tree), AppleSpell 0.68, WindowServer 0.64, Brave 0.59.

What the scored run measured: **every frame of every run at 33.2 to 33.5 ms**, i.e. 30.03 fps median and 29.9 fps 1 % low on webgpu high, medium and **low (192 draw calls)**, on webgl2 medium and at 1000x alike; 600 of 600 frames over 25 ms in each run, no frame faster. A renderer cost does not produce one identical frame time across a 2.7 x spread of draw calls; this is a 30 Hz pacing cap. In the standalone run 13 minutes earlier, webgpu medium and low still ran at 59.9 / 59.5 and webgpu high at 59.9 median, then webgl2 and 1000x dropped to 30.0.

My reading (not proven; I did not instrument Chrome): the Mac was on battery at about 15 % and falling. Chrome's energy saver caps the frame rate to 30 fps on battery at low charge, and headless Chrome paces requestAnimationFrame to the display. The standalone run crossed that point mid-run; the scored run was under it throughout. **So check 6's desktop rows this round measure the machine's power state, not the build.** The scorer cannot see that: its trust rule looks at CPU competing load only. The scores stand as written; I did not re-run or re-score.

Load, as measured (scored run): **first view 3.97 s** (ready 3,955 ms, first frame 3,968, world built 694); **9,990,181 bytes before the view** at 50 Mbit/s, minimum wire time 1,598 ms; **refused by the guard as "NOT physically consistent", as in round 12.** Bytes after the view 31,184,686; 41,174,867 by the end. Standalone: unthrottled ready 3,619 ms with 14.49 MB, throttled ready 3,548 ms with 9.99 MB, refused the same way.
- Against round 12: bytes before the view **13.58 MB -> 9.99 MB (-26 %)**, which is D125/D129's deferral working. First view **2.98 s -> 3.97 s (+1.0 s, worse)**. Part of that is likely the battery state and the busy machine; I cannot separate them.
- The guard still compares 1.6 s of wire time with `worldBuiltMs` (0.69 s), not with `ready` (3.96 s). By the scorer's own first-view reading the load is physical and inside 8 s. Round 12's proposal (D120 ruling 2) stands; still Dennis's decision.
- Bundle 54.0 MB -> 54.5 MB.
- Phone: not measured; the only record is 699 build inputs old.

**Proposal (scorer, not mine to change):** record the power source and battery level with each check 6 run (`pmset -g batt`, and Chrome's energy-saver state if it can be read), and flag the run untrustworthy on battery, as it does for competing load. A desktop budget measured under a 30 Hz cap should not count either way.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R13 | R12 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | leading man looks at his work (gain); floor tote box gone; same cap and lean down the row |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | unchanged |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.92 | 0 | unchanged; crossed braces |
| R004 | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 | 2.08 | 0 | flywheel racks grey (cast iron), still not the plate's pale stacks |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 | 2.08 | 0 | unchanged |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | unchanged |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | **NEW: pale specks and a crack in the near man's back hair** |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.92 | 0 | **NEW: same defect on the near man** |
| W01 | 2.5 | 2 | 2 | 2 | **3** | 3 | 2.42 | 2.33 | **+0.08** | aisle boxes gone, period stock truck (seven-round item closed) |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | crouch still one stance; neck diamond on two men; brim sliver |
| W03 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.17 | 0 | totes gone; cloth now a flat tan block |
| W04 | 2.5 | **2.5** | 2.5 | 1.5 | 2 | 3 | 2.33 | 2.25 | **+0.08** | board now sawn planks, not plywood |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | face streak gone; talon hand tips stay |
| W06 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | blotches gone; floor clean, no readable oil soak |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | canvas folds; shoes still socks |
| W08 | 2.5 | 2 | 2.5 | 1.5 | 2.5 | 3 | 2.33 | 2.33 | 0 | cast-iron stacks; shoes still socks |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | sheet mottled (known) |

Photo mean **1.97** (1.97), tour **2.31** (2.29). Only two tour moves, each one named fault removed (`renders/round-13/critic/W01_truck_r12_r13.jpg`, `W04_board_r12_r13.jpg`). Each move is 0.08, which is inside one critic's drift; I made them only because the named fault is gone.

**Tone against the plates** (`tone_stats`, same crops and measure as rounds 09 to 12): **mean |log2(render/plate)| whole frame 0.350 -> 0.347, top third 0.251 -> 0.285 (worse).** Per view the frame ratios are within 0.06 of round 12; R004 1.06 -> 1.00, R003 top 1.05 -> 1.10, R111 top 1.49 -> 1.57. This agrees with D123's agent figures (0.349 -> 0.347, top 0.267 -> 0.282). No tone gain this round; R001's bottom third is still 3.93 x the plate.

**Worst criteria over all 18 images (unchanged order):**
1. **People** (photo 1.63, tour 1.70). Every man in a row takes one stance (W02 crouch; D124/D127's variation is too small to read at tour distance); men pass through men (R108, W04); flash near men are the brightest, flattest shapes (R111, R112) and now carry a hair defect; shoes read as socks (W02, W07, W08); hand tips read as talons (W05).
2. **Materials** (photo 1.56, tour 2.05). Floors are calmer than in round 12, but at walking height they read as clean, even planks. The oil soak under machines that D123 put in the mask is not legible at W06 or W08 (`W06` floor crop seen at full size). Machine plinths carry a pale chipped-paint pattern that reads as camouflage (W06). Cloths are flat blocks (W03) or mottled (W10).
3. **Lighting** (photo 1.88, tour 2.30). R001 lower third 3.93 x the plate; R111 2.2 x.

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %.** Mean confidence 0.94 (round 12: 0.94). Least certain: P07 (R002, 0.85, the smallest pair; leaned on round 12's words) and P05 (R004, 0.90). The flash plates (P03 R111, P04 R112) were decided by the pale near man in braces and apron seen from behind. P02 (R108) was decided by one cap shape and one lean. P06 (R001) was decided at 0.99 for the sixth round running, by one broad flat cap and one lean repeated down the row.

### N5. Everything that is worse than round 12

- **Check 6: 33.3 -> 0.0; overall 71.6 -> 66.1** (N2). Both desktop budgets fail at a flat 30.03 fps on every tier. My reading is that this is a battery frame cap, not the build; the scored run was not flagged busy.
- **First view 2.98 s -> 3.97 s** (bytes before it went down, 13.58 -> 9.99 MB). The load guard still refuses it.
- **NEW head defect: pale specks and a thin pale crack in the back hair, under the cap, of the near man at R111 and R112** (`renders/round-13/critic/R111_R112_hair_r12_r13.jpg`, round 12 left, round 13 right). Round 12 showed a solid dark back of the head there. The change list does not name it. It is not the "hole behind the ear" (that one is at the ear; this is at the back of the skull). My guess is a gap between the hair shell and the head part (D124 step 1 lifted the hair shell), but I have not traced it. It sits on the brightest figure of two flash plates.
- **Tone top third 0.251 -> 0.285** (slightly worse, mostly R003 and R111).
- **Check 5 C1a now reports "held max 14"** men in the running-open sample (round 12: 0); last sample 0, so it passes. That is likely the bodies now loading after the first view (D125). Not a failure; noted for the frontend.
- **Unchanged:** check 1 at neutral pace (60.4 / 0.0); check 3's State B arm (ninth round); the clone stance; R001's lower third.

**Gains:**
- W01's aisle boxes are gone after seven rounds; the stock truck reads as period.
- W04's plywood board is now sawn boards.
- The W05 face streak is gone; R001's leading man looks at his work at the matched camera.
- The round-12 floor blotches are gone (W03, W06, W08).
- Bytes before the first view -26 %.
- Check 5 frames over 100 ms excluding loads: 0 (standalone).

### N6. The change list checked against what I measured

- D122 stock truck at W01: **true**, seen; `magneto_A.json` swaps three totes for `prop.truck.stock_load`. Rack flywheels cast iron: **true** (grey stacks at R004, W06, W08). Tank stock: slice 2, not rendered by me, not checked.
- D123 floor wear and sawn boards: **true for the boards** (W04). For the floor, the blotches are gone and the floor is calmer, but **"floor wear from the layout" is not legible** at the tour cameras I looked at full size (W06).
- D124/D127 head fixes: the **W05 face fold is fixed (true)**; the R001 gaze is clamped at the matched camera (true; at the close pose 1.2 m forward his eyes still turn sideways). **Not true as written in D124: "hole behind the ear at W02 closed"**; two W02 men still show the dark diamond behind the ear (`renders/round-13/critic/W02_necks_r13.jpg`). The change list itself lists it as known, so the list is consistent; D124's wording is not.
- Per-man stance variation: present, **too small to read at W02, R001 or R003**.
- D126 line AO re-bake (tote rectangles): the floor under the old tote places shows no dark rectangle at W01 or W03 (true).
- Historian/environment "documents and `plant.json` data only, no geometry": **true**. Since round 12, `world/layout/` changed only in `magneto_A.json` (truck) and `plant.json` (a new `ends` data block and one note); `world/cameras/` only in `slice2/R008.json` `notes`; nothing under `sim/` or `scorer/`.
- D129 end-grain UVs: board ends show end-grain stripes (W02 crates, W06 bench); I read them as heavy horizontal striping rather than end grain at tour distance. Not scored on its own.
- I found nothing in the list that is untrue as a statement of what was merged. The two "true but not visible" items are D123's floor wear and D124/D127's stance variation.

### N7. Guardrails and scorer coverage

1. **Leakage: clean as far as I can check.** The scorer scanned 488 files with 0 hits. No `sim/` file changed since round 12, so round 12's manual slice 2 grep still holds. I grepped every line added since 591db31 under `world/`, `ui/` and `assets/*.json` for the magneto targets and the public chassis figures (728, 748, 93, 350, 158, 1212, 750): one hit, an incidental "27 of 93 band vertices" in a crowd comment. Not a full slice 2 leakage check; only the judge can do that.
2. **Tuned inputs:** none found against a plate. The materials changes of D123 (floor `stain.away` 0.25 -> 0.06, `film.mottle` 0.6 -> 0.35, `mat.wood_raw` tint) are moves made because the QA critic and the chief architect said the floor and board "read" wrong. They are marked `estimate` with a reason, so they are not a guardrail 2 finding. But they are tuned toward a reviewer's eye, not toward a source. I record that so it can be weighed.
3. **Unsourced, outside check 7's reach (unchanged):** check 7 still does not count `world/materials/` or `world/lighting/`; `maxRatio = 10` (D115) still has no entry in `docs/sources.md`.
4. **Scorer reading, new (N2):** check 6's trust rule ignores power source and frame-rate caps.

### N8. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B causal arm below noise |
| 4 | **FAIL** | photo 1.97, tour 2.31, fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent |
| 6 | **FAIL** | desktop not met at a 30 Hz cap (battery, N2); load refused by the guard; phone not measured |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate.**

### N9. Highest-value fixes per role (ranked)

**Chief architect**
1. Re-run check 6 on mains power before reading anything into the desktop rows (N2). Rule, with Dennis, on recording power state in check 6's trust flag, and on the load guard (D120 ruling 2, open since round 12). Until both are settled, check 6 says little about the build.
2. Owner phone run on this build (699 inputs since the only record).
3. Re-pick R108's fixed points.

**Crowd builder**
1. The new back-of-head hair specks and crack at R111 and R112 (on the brightest figure of two flash plates). Trace them first: hair shell against head part after D124 step 1.
2. Stance variation that reads at tour distance: different foot stagger and knee bend per man at W02, and a second brace stance for R003 (D127 ruling 3). The small angles of D124 do not register.
3. The remaining W02 neck diamond (two men), the cap-brim sliver, and shoes with sole and heel.
4. Talon hand tips (W05) and men through men (R108, W04).

**Materials**
1. Make the layout floor mask legible at walking height: oil soak dark and glossy under the W06 and W08 machines. Calmer is not the same as worn.
2. The machine-plinth chipped-paint pattern that reads as camouflage (W06).
3. W03 rag shape (with machinery), W10 sheet (with machinery and lighting).

**Lighting / photo chain**
1. R001 lower third (3.93 x the plate) and R111 (2.2 x): D127 ruling 1 says scene content, not lighting. The only remaining lever I can see is the missing men in the path trace. No fitting (D082).
2. Haze in the bake (D127 ruling 2), when it is revisited.

**Frontend / performance**
1. Get the first view time back down: it rose 2.98 -> 3.97 s while bytes fell; find whether that is decode on the main thread (D125 risk) or this run's battery state.
2. "held max 14" men in C1a: confirm that is the deferred body load and that no man is visibly missing in the first seconds.
3. WebGL2 fallback (not measurable this round: 30 Hz cap).

**Machinery / environment**
1. W03 rag as a draped shape; the W10 tarpaulin mesh (D129).
2. End-grain striping reads heavy at tour distance (W02 crates, W06 bench).

### N10. What I did not finish or could not verify

- **Check 6 cause:** the 30 Hz cap blamed on battery energy saving is my reading of the frame-time distribution, `pmset -g batt` (15 %, discharging) and the standalone run's mid-run switch. I did not inspect Chrome's energy-saver state, and I did not re-run on mains (I cannot plug the machine in).
- **Slice 2:** not rendered this round (round 12 N6 views). No slice 2 geometry changed since round 12, and with the battery at about 30 minutes I put the commit first.
- **The new hair defect:** seen at two cameras, not traced to a body or a mesh, and not looked for at every tour waypoint at full size.
- **Close faces:** only the two poses of rounds 11 and 12.
- **Penetration, face registration:** not measured by me; agent figures in D124 and D127 only.
- One critic, one scale; moves of 0.08 are inside drift.
- Blindness: before the picks I had read round 12's notes, picks and visual file and D120 to D129, which describe the renders in words, plus the render sidecars (JSON). Knowledge of the R001 NARA print from training cannot be excluded.
