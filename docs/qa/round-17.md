# QA round 17: scorer output

- Commit: `f1b3111db3201bbe52e39162587c8afd9275c0d8` (working tree had uncommitted changes)
- Date: 2026-12-16T12:15:20.756Z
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
| 6 | Performance | 16.7 | FAIL | 1 of 6 budgets met; desktop NOT met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **68.9** | |  |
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
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 17; before picking had opened only renders/round-17/blind/P01..P08.png and one 2.2x enlargement of P04.png made from that pair alone (no round-17 or earlier render image, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, no blind key of any round); no tone statistics run before the picks; had read round-16.md (with its picks, per-view notes and R004 tells), round-16.picks.md, the round-16 critic's notes script and D160, D161, D164, D167, D168, D169 describing the renders in words and figures, the render logs (path, size, sim hash) and four sidecar fields (commit, tree clean, tier, backend); picks recorded in docs/qa/round-17.picks.md and committed (f1b3111d) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 16's words for the renders matched several pairs. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-17/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-17/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-17/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-17/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 |
| R108 | renders/round-17/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-17/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-17/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-17/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-17/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-17/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-17/tour/W03_A_t1800_colour.png | 3840 | 2.25 |
| W04 | renders/round-17/tour/W04_A_t1800_colour.png | 3840 | 2.33 |
| W05 | renders/round-17/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-17/tour/W06_B_t1800_colour.png | 3840 | 2.58 |
| W07 | renders/round-17/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-17/tour/W08_B_t1800_colour.png | 3840 | 2.42 |
| W09 | renders/round-17/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-17/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 8395c95be9: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 17; before picking had opened only renders/round-17/blind/P01..P08.png and one 2.2x enlargement of P04.png made from that pair alone (no round-17 or earlier render image, no reference photo file, no progress snapshot, no renders/dev file, not pairs.json, no blind key of any round); no tone statistics run before the picks; had read round-16.md (with its picks, per-view notes and R004 tells), round-16.picks.md, the round-16 critic's notes script and D160, D161, D164, D167, D168, D169 describing the renders in words and figures, the render logs (path, size, sim hash) and four sidecar fields (commit, tree clean, tier, backend); picks recorded in docs/qa/round-17.picks.md and committed (f1b3111d) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 16's words for the renders matched several pairs., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R112 | right | 0.96 | right | no |
| P02 | R108 | right | 0.94 | right | no |
| P03 | R003 | right | 0.93 | right | no |
| P04 | R004 | right | 0.9 | right | no |
| P05 | R001 | right | 0.99 | right | no |
| P06 | R111 | right | 0.96 | right | no |
| P07 | R002 | right | 0.9 | right | no |
| P08 | R110 | left | 0.95 | left | no |

Not met:

- photo rubric >= 3.5: 1.98
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.34
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `c62e968c-8743-48d4-909b-8d6d323906b9` in this invocation (commit f1b3111db3, 155 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 14 ms after the first view (first view 2800 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 1.001 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.3 s (wall): proxies max 0, held max 0 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.648; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 148; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"station","id":"magneto.B.s05"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 92.2 % / 62.5 %; operations completed 26 / 28; real click on a man selects a worker: w3; worker inspector |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29117800: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29183500: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29117800: report window 28800000-29117800, units 12 (headless seed 1: 12 since the origin, 1078 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58445" ms left after the play check; resolve |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 2 of 3440, max frame 133.30 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

1 of 6 budgets met; desktop NOT met; phone not measured (1 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `e8fc7061-26e5-4672-8599-4ae9ae4e0d15`, idle: peak competing load 3.46 cores, mean 1.59 (threshold 4 cores in any 5 s interval, 38 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 57084006 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 100 %, mean 89.8 % over 38 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: python3.13 (up to 1.56 cores, 3 interval(s)), Brave Browser (up to 0.54 cores, 27 interval(s)), WindowServer (up to 0.47 cores, 38 interval(s)), Brave Browser He (up to 0.23 cores, 20 interval(s)), ghostty (up to 0.13 cores, 32 interval(s)), Code Helper (up to 0.11 cores, 12 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.52 fps | 808 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.80 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | NO | 29.91 fps | mean of the slowest 1 % of 808 frames; 99th-percentile figure 29.94 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | not measured | 3.03 s | max(ready 3024, first frame 3029, world built 811) ms; 7667946 bytes before the view, minimum wire time 1227 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted |
| total download streamed progressively | NO | 36038469 bytes after the first view | 7667946 bytes before the first view, 43706415 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 737 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 737 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 737 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 808 | 59.52 | 29.91 | 29.94 | 33.50 | 526 | 1124147 |
| webgpu medium | 60x | 1176 | 59.88 | 29.98 | 30.03 | 33.40 | 515 | 1005272 |
| webgpu low | 60x | 1200 | 59.88 | 59.52 | 59.52 | 16.80 | 195 | 579242 |
| webgl2 medium | 60x | 836 | 59.88 | 2.41 | 6.67 | 1700.00 | 501 | 987592 |
| webgpu high | 1000x | 428 | 59.88 | 29.92 | 29.94 | 33.50 | 537 | 1132799 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 808 | 392 | 33.2 / 33.3 / 33.5 | 1 / 2 / 26 | 33 / 50 / 450 | 0 | 0 | 1, 4, 8, 11, 15, 18, 22, 25, 28, 31, 34, 36, ... |
| webgpu medium | 60x | 1176 | 24 | 33.3 / 33.3 / 33.4 | 1 / 4 / 78 | 33 / 83 / 1317 | 0 | 0 | 673, 675, 753, 772, 776, 785, 789, 790, 793, 796, 798, 849, ... |
| webgpu low | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 0 |  |
| webgl2 medium | 60x | 836 | 157 | 33.2 / 33.4 / 1700.0 | 1 / 4 / 27 | 33 / 83 / 1717 | 0 | 0 | 0, 2, 4, 5, 8, 12, 39, 43, 44, 46, 50, 53, ... |
| webgpu high | 1000x | 428 | 174 | 33.2 / 33.3 / 33.5 | 1 / 2 / 34 | 33 / 50 / 583 | 0 | 0 | 0, 3, 6, 8, 11, 13, 16, 19, 21, 23, 26, 28, ... |

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (128 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S336, S337, S338, S343, S346: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6516 numbers in world/layout/*.json: sourced 856 (13.1 %), estimate 5660 (86.9 %; 1672 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 86.9 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 512 files; 0 allowlisted hits)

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
| background_se.json | 1672 | 0 | 1672 (1672) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| chassis_B.json | 70 | 42 | 28 (0) | 0 (0) | 60.0 % | 40.0 % | 0.0 % | 40.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 11 | 0 | 11 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 401 | 211 | 190 (0) | 0 (0) | 52.6 % | 47.4 % | 0.0 % | 47.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 538 | 417 | 121 (0) | 0 (0) | 77.5 % | 22.5 % | 0.0 % | 22.5 % |
| **all** | 6516 | 856 | 5660 (1672) | 0 (0) | 13.1 % | 86.9 % | 0.0 % | 86.9 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.98
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.34
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: desktop.low1 (desktop 1 % low >= 45 fps) not met: 29.91 fps; mean of the slowest 1 % of 808 frames; 99th-percentile figure 29.94 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: load.first (first interactive view <= 8 s at 50 Mbit/s) not met: 3.03 s; max(ready 3024, first frame 3029, world built 811) ms; 7667946 bytes before the view, minimum wire time 1227 ms; NOT physically consistent (faster than the bytes can cross the link): not accepted
- Check 6: load.progressive (total download streamed progressively) not met: 36038469 bytes after the first view; 7667946 bytes before the first view, 43706415 by the end of the progressive load
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 737 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 737 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-16. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md`, and I did not open the July 1914 magneto photographs. No web request, no download, no Blender. All scored renders are of `8395c95b` (head of `main` at the start, clean tree; sidecars `treeClean: true`, high/webgpu). The scorer header names `f1b3111d`, my commit of the picks file (docs only); "uncommitted changes" there are my untracked round-17 inputs (visual file, blind key, standalone ui file, renders).

**Machine.** On mains throughout: `pmset -g batt` read "AC Power, 100 %, charged" at 11:54 UTC (start; load average 3.13 / 4.61 / 6.02), 12:08 UTC (before the scored run; 3.45 / 4.39 / 5.16), 12:15 UTC (after it; 5.16 / 4.97 / 5.15), 12:18 UTC (before run 3; 3.64 / 4.34 / 4.85) and 12:21 UTC (end; 4.33 / 4.40 / 4.77). **Not as quiet as round 16** (round 16 before its scored run: 2.90 / 3.17 / 3.66): nothing else of the project ran and no Blender, but inside check 6 the scorer's own sampler saw an unattributed `python` process at up to 1.56 cores for the first 15 s (not mine; gone when I looked), the owner's Brave browser at up to 0.6 cores from 70 s on, `duetexpertd` 0.66, and `MTLCompilerService` (Metal shader compiler, outside the run's process tree) at up to 2.4 cores at 100 to 120 s. Peak competing 3.46 cores, mean 1.59 (round 16: 0.75 / 0.42), under the 4-core "busy" line, so the run counts. Free memory 0.1 to 0.2 GB for most samples; swap in use 4.6 of 6 GB after the runs. Only the owner's Vite server on 5391 (pid 78694) and the node listener on 7265 (pid 20939) were running beside me, neither touched.

Method, as round 16 (16 -> 17):
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px, high/webgpu), the ten waypoints (colour, 3840 px), the critic-only colour R001, R004, R108 and the two close poses (`build/qa17/render_all.sh`, exit 0), without opening any image. Sim state hashes equal round 16's (64cb68d15d545507 State A, f28918d7f25d02ad State B).
2. `npm run blind:pairs -- --round 17 --photos R001,R002,R003,R004,R108,R110,R111,R112`. Opened only `renders/round-17/blind/P01..P08.png` and one 2.2x enlargement of P04 made from the pair alone; wrote and committed `docs/qa/round-17.picks.md` (f1b3111d) before opening anything else. I opened no blind key of any round.
3. `npm run check:ui -- --round 17 --skip-build --json docs/qa/round-17.ui.standalone.json` (13/13, console errors 0, 0 of 3,397 frames over 100 ms incl. loads, max 100.0 ms), then `npm run check:photo -- --skip-build` (curve 20/20 PASS; all 17 fixed points of R001, R003, R004 in band, 0.979 to 1.029; exit 1 only for the stale R108 points, the owner's to re-pick). **No standalone check 6 before the scored run.**
4. Scored the matched views on sheets of plate | round-16 | round-17 (`build/qa17/sheet_*.jpg`, scratch; plates are reference only), the tour on round-16 | round-17 pairs, pixel-difference grids (`build/qa17/pdiff.log`), 3x crops of what moved (`renders/round-17/critic/*_r16_r17.jpg`), tone statistics (`renders/round-17/critic/tone_stats_round17.json`, `tone_r16_r17.txt`) and a floor-zone luma measure of the tour (`build/qa17/floor_luma.log`).
5. Wrote `round-17.visual.json`; ran `npm run score -- --round` (exit 0, 12:08 to 12:15 UTC); read the key only through the scorer's table.
6. After the scored run: `npm run check:perf -- --skip-build --json docs/qa/round-17.perf.repeat-N.raw.json` for N = 2, 3 (without `--round`, so the scored raw file is untouched). Not scored, not averaged.

### N1. Rounds 14 to 17, as measured

| Check | R14 | R15 | R16 | R17 (scored) | Change R16 -> R17 |
|---|---|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 PASS | 82.4 / 62.1 PASS | 82.4 / 62.1 PASS | **82.4 / 62.1 PASS** | 0 (no `sim/` change; CAL-08 still NOT CONVERGED, all three fitted values on bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0 | 60.4 / 0.0 | 60.4 / 0.0 | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | 99.7 | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32, thirteenth round |
| 4 Visuals | 14.58 | 14.76 | 14.64 | **14.76** (photo 1.98, tour 2.34, fool 0 of 8) | **+0.12** (tour +0.017: W04, W08) |
| 5 Interaction | 100 | 100 | 100 | **100, not excellent**; 2 of 3,440 frames > 100 ms incl. loads, 0 excl., max 133.3 ms | 0 |
| 6 Performance | 33.3 | 33.3 | 33.3 | **16.7 (1 of 6): desktop 1 % low NOT met** | **-16.7** |
| 7 Sourcing | 100 | 100 | 100 | **100**; leakage 0 in 512 files | 0 |
| **Overall (builders)** | **71.7** | **71.69** | **71.67** | **68.91** | **-2.76** |

**The headline is a regression: overall 71.67 -> 68.91, all of it check 6.** The scored run's check 6 is the first run of the session. In it the high tier was in the slow state from its first frames (1 % low 29.91, 392 frames over 25 ms), so the desktop 1 % low budget failed and check 6 fell from 2 of 6 to 1 of 6. Check 4 gained back exactly what the D152 drop cost in round 16 (+0.12). Nothing else moved.

### N2. Check 6: three runs (run 1 scored, runs 2 and 3 not scored, not averaged)

| Run | UTC | busy | peak / mean competing cores | trustworthy | readyMs unthrottled | 50 Mbit: readyMs / worldBuiltMs / bytes at built | webgpu high 60x: median / 1 % low (frames > 25 ms) | webgpu medium | webgpu low | webgl2 medium (max frame ms) | webgpu high 1000x |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 scored | 12:12 | false | 3.46 / 1.59 | false | 2,883 | 3,024 / 811 / 7,667,946 | 59.52 / **29.91** (392) | 59.88 / **29.98** (24) | 59.88 / 59.52 | 59.88 / **2.41** (1,700) | 59.88 / 29.92 (174) |
| 2 | 12:15 | false | 1.81 / 0.83 | false | 2,456 | 2,707 / 728 / 7,667,946 | 59.88 / **29.89** (286) | 59.88 / 59.52 | 59.88 / 59.52 | 59.88 / **18.94** (66.8) | 59.88 / 29.94 (190) |
| 3 | 12:18 | false | 3.34 / 1.14 | false | 3,009 | 3,344 / 891 / 7,667,946 | **30.03 / 29.92** (425) | 59.88 / 51.13 (2) | 59.88 / 59.52 | 59.88 / **12.00** (99.9) | 59.52 / 29.90 (195) |

readyMs per tier (unthrottled, high / medium / low): run 1 2,550 / 2,430 / 2,288; run 2 2,759 / 2,665 / 2,495; run 3 3,050 / 3,003 / 2,583.

What the three runs show (measured; cause not mine to settle):
- **The high tier was in the D150 slow state in 3 of 3 runs, at 60x and 1000x, from the first frames** (round 16: 3 of 5, the first two clean). In run 3 even the median of the high 60x tour is 30 fps.
- **New: the medium tier entered it once** (run 1: 1 % low 29.98, 24 long frames, from frame 673). In round 16 medium never did in five runs.
- **New and large: WebGL2 medium 1 % low 2.41 / 18.94 / 12.00** (round 16: 39.9 to 51.2). Run 1 has a 1,700 ms first frame, an 800 ms frame, and 14 more frames of 116 to 250 ms, all in the first 250 frames of the tour; `MTLCompilerService` ran at up to 2.4 cores in the same stretch of the session. That pattern fits shader compilation during the tour; I cannot prove it. D167 recorded one WebGL2 run at 12 fps (max 383 ms) that "did not repeat"; here it repeats in 3 of 3.
- **The machine was busier than in round 16** (see "Machine" above): mean competing cores 1.59 / 0.83 / 1.14 against 0.42 to 1.00, free memory about 0.1 to 0.2 GB, 4.6 GB swap. So this round cannot separate "the build got heavier" (D167 SH probes and hoisted occluders, D169 lamps-off re-bake and per-man cap shape, all merged since round 16, none measured by a scored check 6 before now) from "the machine state was worse". Both readings fit; the low tier stayed clean in every run on both.
- Load: ready 3,024 ms at 50 Mbit (round 16: 3,129), refused as before by the load guard ("not physically consistent": wire time 1,227 ms against worldBuilt 811 ms).

**Bytes before the first view, 50 Mbit row, from the scorer's request list: 7,667,946 against round 16's 7,551,565: +116,381 (+1.5 %); requests at built 180 -> 182** (same figure in all three runs). Which requests (hash-stripped names):
- `index.js` +81,305 (1,009,532 -> 1,090,837): bundle code, the D167 occluder hoist and SH probes (D167 gave +73,874 gzip) and D169's shirt and cap code (+2,905).
- **`mach.bg.pipe_r112_nw_end.glb` +17,355 and `mach.bg.pipe_r112_cap.glb` +13,235: both now arrive before the first view.** D161 says the cap "stays on the late path" and D164 calls the new end asset "late-loaded"; in round 16's list neither the cap nor the drop appeared before the view. Two requests, +30,590 bytes. Whether they were moved onto the first-view path or only arrive earlier is not verified.
- Re-baked low textures (D169): `shop_se.floor_mask` +4,504, `shop_se.bg.lm.low` +1,186, `shop_se.inst.lm.low` +518, `shop_se.floor.lm.low` -1,648, `shell.lm.low` -78, line AO +4. Probes for line B unchanged in size.
- D168's "+1,659 bytes gzip of first-view JSON" is inside the `index.js` figure; it cannot be split out from the list.
Whole load 43,706,415 (+121,374); `completeMs` at 50 Mbit 9,239 (round 16: 9,203). Bundle 56,918,009 -> 57,084,006.

Phone: **not measured; no phone device available to me.** The only record is now 737 build inputs old.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R17 | R16 | Change | What moved |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 24.6 % of pixels: sleeve folds and soiling (round 16's "fold-free sleeve" tell is gone); caps differ slightly in crown and peak; bottom third 3.88 -> 4.06 x the plate (further) |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 0.7 % |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.92 | 0 | 1.5 % |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.17 | 0 | D152 column gone; member ends in a cap with a thin strap (`R004_overhead_r16_r17.jpg`); globes no longer show a lit bulb |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 | 2.08 | 0 | D152 drop at the right member end gone; strap a thin grey diagonal (`R108_top_r16_r17.jpg`); far lamps no longer lit |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | **pale stone-grained blocks gone, pistons read as dark iron** (`R110_bench_r16_r17.jpg`); bench no denser, centre emptier; frame 1.10 -> 1.22 x plate |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | near bench loads darker; near man unchanged |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.92 | 0 | bench blocks now dark piston runs, slightly denser; near man unchanged |
| W01 | 2.5 | 2 | 2 | 2 | 3 | 3 | 2.42 | 2.42 | 0 | re-bake; floor slightly paler, less saturated |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | coat tones differ; bowed man's head now half behind a shoulder, not in the back (`W02_nearpair_r16_r17.jpg`); trunk and arms still shared |
| W03 | 2 | 2 | 2 | 1.5 | 3 | 3 | 2.25 | 2.25 | 0 | |
| W04 | **2.5** | 2.5 | 2.5 | 1.5 | 2 | 3 | 2.33 | 2.25 | **+0.08** | **D152 column gone**; capped end at the top edge (`W04_W08_top_r16_r17.jpg`) |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W06 | 2.5 | 2.5 | 2.5 | 2 | 3 | 3 | 2.58 | 2.58 | 0 | the short mid-air drop at the member end gone; end capped, still no visible support |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | |
| W08 | **2.5** | 2.5 | 2.5 | 1.5 | 2.5 | 3 | 2.42 | 2.33 | **+0.08** | **D152 column above the men gone** |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | more pale chips on the floor; sheet still mottled |

Photo mean **1.98** (1.98), tour **2.34** (2.33). Two half-steps up, none down: both are the return of round 15's W04 and W08 geometry, now the fault that took them down is gone. As before, I moved a score only where a named fault was gone or a new one appeared and mattered at the view's scale. **R110 materials held at 1.5 although the pale blocks are gone:** rounds 08 to 16 never tied that 1.5 to the blocks (they named sparseness, smooth men and the pale chute pieces, which remain), so the blocks going is a tell change, not a score change. Lamps off is visible in close views (no lit bulbs) and not at plate scale; no score moved on it.

**Tone against the plates** (same measure as rounds 09 to 16): mean |log2(render/plate)| **whole frame 0.343 -> 0.343, top third 0.312 -> 0.310.** Bottom thirds: R001 3.88 -> 4.06, R110 1.29 -> 1.38, R111 2.72 -> 2.81 (all brighter, further from the plates); R004 1.00 -> 0.91, R003 1.11 -> 1.05 (closer). **Tour floor zone (bottom quarter, colour) median luma r16 -> r17:** W01 x1.06, W02 x1.09, W09 x1.09, W10 x1.07 (paler), W06 x0.90, W08 x0.92, W07 x0.95 (darker); saturation down in 7 of 10. Mixed; no score moved on floor tone.

**Per plate, the three strongest tells (blind pair, then confirmed on the plate sheet), against round 16's:**

| Plate | Pair | Tell 1 | Tell 2 | Tell 3 | Against round 16 |
|---|---|---|---|---|---|
| R001 | P05 | one broad flat cap family over smooth, evenly lit faces | clean square bins in perfect perspective, pale plank floor | low contrast, pale overall (lower third 4.06 x the plate) | 1 **same** (caps vary a little); 2 **same**; 3 **changed**: the fold-free sleeve is gone (folds now), its place taken by the pale low-contrast frame |
| R002 | P07 | X-braced stand with a flat disc on top | one man in a white shirt and braces | clean, even, empty room | all **same** |
| R003 | P03 | men from behind in identical crossed braces | even row of pale discs on a tidy bench | room behind even and grey | all **same** |
| R004 | P04 | open, deep, evenly lit aisle with a regular row of domed lamps | plank floor with seams converging in perfect perspective | crisp, separate men in white shirts and dark vests | all **same**; lamps greyer, not glowing (degree only); round 16's minor tell (the dark column) **gone** |
| R108 | P02 | one broad flat cap family, smooth evenly lit faces | all at one lean, shoulder to shoulder | clean trough walls and a plank floor with seams in perfect perspective | 1, 2 **same**; 3 **changed** (the floor now named instead of the regular glazing) |
| R110 | P08 | a tidy, sparse bench (pistons now dark, not pale blocks) | smooth figures in one cap shape standing apart | clean plank floor in perfect perspective, evenly grey empty room | 1 **changed** (pale blocks gone, tidiness stays); 2, 3 **same** |
| R111 | P06 | pale near man in crossed braces from behind, the brightest, smoothest shape | tidy bench | even plank floor with seams, evenly grey far room | all **same** |
| R112 | P01 | the same pale near man in crossed braces from behind | sparse bench (loads now dark) | smooth figures, even grey room | 1, 3 **same**; 2 **same** in kind (blocks now dark) |

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %, tenth round at 0. Mean confidence 0.941** (round 16: 0.944). Per plate, round 16 -> 17: R001 0.99 -> 0.99, R002 0.90 -> 0.90, R003 0.94 -> 0.93, **R004 0.90 -> 0.90**, R108 0.94 -> 0.94, R110 0.96 -> 0.95, R111 0.96 -> 0.96, R112 0.96 -> 0.96. The two that dropped by 0.01 are inside my repeatability.

**R004: the three round-16 tells still decide the pick, unchanged, confidence 0.90.** (1) The open, deep, evenly lit hall with a regular lamp row: the lamps no longer glow, but at pair size they read as the same row of pale domes, and the vista is as open and even as before (render/plate frame 0.95, top 0.92). (2) The floor: planks with seams converging in perfect perspective; bottom third now 0.91 of the plate (was 1.00), slightly darker, the seams no less visible at pair size. (3) Crisp, separate men in white shirts and dark vests: no change (D169 changed shirt cloth, not tone). What changed at R004 is minor: the dark column (round 16's minor tell) is gone. **I still do not expect R004 to fool a strict viewer.**

### N5. D161 exit condition: does the strap read as a tell?

**No, in every view where it can be seen.** R004: a thin grey hanger rising from the rounded cap into the roof, one of many thin verticals and diagonals there (`R004_overhead_r16_r17.jpg`). In the blind pair I noticed a short pale vertical near the top centre and checked it afterwards: it is the pale shaft drum present in round 16 too, not the strap. R108 (D164's "view to watch"): a thin grey diagonal against the glazing, at 3x indistinguishable from the other hangers (`R108_top_r16_r17.jpg`); I did not notice it in the blind pair. R112: not visible at plate scale. R111, W04, W08: out of frame. W06: the end shows a cap, no strap in frame. By D161's own condition the strap stays. The cap itself is not a tell either. One unrelated point: the strap's asset and the old cap now arrive before the first view (N2), against D161 and D164's "late path".

### N6. Everything that is worse than round 16

- **Check 6: 33.3 -> 16.7; overall 71.67 -> 68.91.** Desktop 1 % low 29.91 in the scored run (first run of the session); 3 of 3 runs in the slow state on the high tier from frame 1; once on medium (new); WebGL2 medium 2.41 / 18.94 / 12.00 with a 1.7 s frame (new in size). Not attributed between the build (D167, D169 unmeasured by a scored check 6) and a busier, memory-short machine.
- **Bytes before the first view +116,381** (`index.js` +81,305; two pipe-end assets +30,590 now on the first-view list; re-baked textures +4,486 net).
- **R001 lower third 3.88 -> 4.06 x the plate**, R110 frame 1.10 -> 1.22, R111 frame 2.20 -> 2.27: brighter, further from the plates; tour floors paler in four State A / B views, less saturated in seven.
- **Check 5 scored run: 2 of 3,440 frames over 100 ms incl. loads (round 16: 3 of 3,394), max 133.3 ms (116.6)**; standalone 0 of 3,397. Same class.
- **Unchanged:** check 1 at neutral pace 60.4 / 0.0; check 3's State B arm (thirteenth round); fool rate 0 (tenth round); W10 sheet; the stale R108 fixed points.

**Gains:**
- The D152 drop is gone from every view (R004, R108, W04, W06, W08): check 4 +0.12, back to round 15's level.
- R110 to R112 benches: no more pale stone-grained blocks (D168).
- R001 sleeve folds; caps differ man to man (D169); W02 coat tones differ (D163).
- Lamps off: no glowing bulbs in close views, consistent with D165's evidence.

### N7. Where check 4's points go, ranked (faults in order of how much they hold check 4 down)

Check 4 = mean(R, F) = mean(29.5, 0) = 14.76. R = 100 x (rubric 2.18 - 1) / 4 over all 18 images. Cost = what raising that criterion to 3.5 everywhere would add to check 4.

| Rank | Cause | Measured | Cost (points of 100) |
|---|---|---|---|
| 1 | **Fool rate 0 %** (8 of 8, mean confidence 0.941, tenth round at 0); R004 decided by open even vista + lamp row, floor seams in perfect perspective, crisp separate white-shirted men | F = 0 | up to 50 (10 % fool rate = +12.5) |
| 2 | **People** (photo 1.63, tour 1.70): one cap family and lean (R001, R108), pale clipped near man in crossed braces from behind (R003, R111, R112), smooth mask faces, rows sharing trunk and arms (W02), men overlapping | 1.67 | 3.8 |
| 3 | **Materials** (photo 1.63, tour 2.15): clean evenly lit plank floors where the plates are dark (R001 lower third 4.06 x the plate), new-looking paint, pale chute pieces | 1.92 | 3.3 |
| 4 | **Lighting** (photo 1.81, tour 2.30): R001 and R111 too bright; deep vistas evenly lit where the plates are murky | 2.08 | 3.0 |
| 5 | **Geometry** (photo 1.88, tour 2.45): regular empty roof grid; R004's open deep aisle; member end capped but unsupported at W06 | 2.19 | 2.7 |
| 6 | **Props** (photo 1.94, tour 2.45): tidy, sparse benches against the plates' tangles (R110 now darker, not denser) | 2.22 | 2.7 |
| 7 | Period | 3.00 | 1.0 |
| - | 8 of 20 reference photos | gate | blocks a pass whatever the score |

### N8. Did check 4 move? Repeatability

Check 4 over six rounds: 14.35, 14.47, 14.58, 14.76, 14.64, **14.76**. Fool rate 0 of 8 in all; mean confidence 0.94 in rounds 13 to 17. This round's +0.12 is two half-steps, each tied to an object that went (the drop). Repeatability not measured (no blind re-score); my estimate stays about +-0.2 points of check 4. **Verdict: flat; the round restores round 15's level.**

### N9. Guardrails and scorer coverage

1. **Leakage: clean as far as I can check.** Scorer: 0 hits in 512 files. No `sim/` or `scorer/` file changed since round 16 (`git diff e5b8c59c..8395c95b`). I grepped every added line under `world/`, `ui/`, `assets/`, `sim/` (non-binary) for the magneto targets and the public chassis figures 728, 748, 1212 and 93: no hit. Not a slice 2 leakage check.
2. **Tuned inputs: none found.** Roof haze 0.012 -> 0.008 (`world/lighting/shop_se.json` `extinction_src`) is bracketed from the R001 plate and documents, explicitly not from a render of the twin, and labelled "estimate, bracketed" with a range 0.003 to 0.015; the record states that 0.012 was itself a fit to plate ratios before D082 and is withdrawn as a basis. That is a move away from a fitted value, not toward one. Lamps `on: false` is sourced to S001 p.404, S330, S142 with a plate reading (medium). `mat.cast_iron_machined_small` tint 0.7 -> 0.195 restores the entry's own recorded target (linear about 0.10) rather than a plate grey (D082). New source ids S330, S359, S363 resolve in `docs/sources.md`.
3. **Unsourced, outside check 7's reach (unchanged):** check 7 does not count `world/lighting/` or `world/materials/`, where this round's lighting inputs live; the haze stratification (roof 2 to 4 x floor) has no source and says so; `maxRatio = 10` (D115) still has no `docs/sources.md` entry.
4. **Records against measurement:** D161 and D164 say the pipe-end assets are on the late path; the scorer's first-view list has both before the view (+30,590 bytes). D168 asked for its bytes to be read off the request list: they are inside `index.js` (+81,305 in all) and cannot be split. D169's "+2,905 bytes first view" is consistent with the list but not separable.
5. **Scorer readings (proposals only, unchanged in substance):** (a) the load guard compares wire time with `worldBuiltMs`, not `ready`; by `ready` the load is physical and inside 8 s. (b) Check 6's trust rule counts CPU only: this run had 0.1 to 0.2 GB free memory, 4.6 GB swap and a Metal shader compiler at 2.4 cores outside the run's tree, and still read "idle"; propose recording free memory and swap in the trust rule's output and treating `MTLCompilerService` as the run's own load (it compiles the run's shaders) rather than as competition. (c) A single scored check 6 run decides a budget that flips with machine state: propose scoring check 6 on the median of three same-session runs, with all three reported. (d) `check_perf --round NN` after the scorer overwrites the scored raw file (I avoided it). (e) `scorer/ui/fixed_points.json` R108 points stale (owner's).

### N10. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B causal arm below noise |
| 4 | **FAIL** | photo 1.98, tour 2.34, fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent |
| 6 | **FAIL** | desktop 1 % low 29.9 in all three runs; load refused by the guard; phone not measured |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate.**

### N11. Highest-value fixes per role (ranked)

**Chief architect**
1. Check 6 is now failing on the desktop budget in 3 of 3 runs, with WebGL2 medium collapsing too. Before more visual merges, get one controlled measurement that separates build from machine: `main` at e5b8c59c (round 16) and at 8395c95b, back to back, same session, after a reboot or with free memory restored, each with the scorer's own check:perf. Two merges since round 16 changed GPU work (D167 SH probes and occluder hoist; D169 re-bake and per-man cap shape) and none had a quiet check:perf on `main` after it.
2. The pipe-end assets on the first-view path (+30,590 bytes): decide whether the late path is the rule (D151) and have it enforced by a check, not by the merge note.
3. Owner phone run (737 inputs since the only record); check 4's route is still with Dennis.

**Frontend / performance**
1. WebGL2 medium: 1.7 s and 0.8 s frames plus a dozen of 116 to 250 ms in the first 250 frames of the tour, 3 of 3 runs: test the shader-compilation reading (count programs compiled during the tour; pre-compile at load if so).
2. High tier slow state from frame 1 in 3 of 3 runs, medium once: measure the high tier's GPU frame time by pass on the current build on a quiet machine, and compare with round 16's build.
3. Load guard reading (scorer proposal N9 5a) and `readyMs` drift.

**Lighting and materials**
1. Floors still bright where the plates are dark: R001 lower third 4.06 x the plate (up from 3.88), R110 and R111 bottoms brighter this round; R004 floor seams still a decisive tell.
2. The flash-clipped near man at R111 and R112 (D169's finding): read the flash model and print curve first, then rule; he decides two blind pairs.
3. D169's two open faults (east wall dado UV2 borrowing; `floor_mask` staining under overhead pipes).

**Machinery / environment**
1. Bench density at R110, R111, R112, R003 (now dark but still sparse against the plates' tangles); the pale chute pieces at R110.
2. Keep the strap (N5); W06 member end still capped with no visible support.
3. East wall dado UV2 (D169 fault 1, the environment builder's part).

**Crowd builder**
1. The pale near man in crossed braces from behind (R003, R111, R112) and the one cap family and lean (R001, R108): four of eight blind picks.
2. Faces: smooth, mask-like, evenly lit (R001, R108).
3. W02 shared trunk and arm set.

### N12. What I did not finish or could not verify

- **Phone:** no device; not measured.
- **Cause of check 6's fall:** build against machine state not separated (N2). The `python` process at the start of check 6 is unattributed; I ran no Python during the scored run.
- **Whether the two pipe-end assets are on the first-view path by code or only arrive early:** not read in code.
- **Repeatability of my rubric:** estimated, not measured.
- **John R room (slice 2):** not rendered this round.
- One critic, one scale; moves of 0.08 are inside drift. Blindness as in the picks file; I had read round 16's words for each render and D160 to D169's descriptions.

Rough token use for this round: about 150k (Opus 5.5).
