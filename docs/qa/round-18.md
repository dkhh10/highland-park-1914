# QA round 18: scorer output

- Commit: `58a5aa485eb5bf2af282cfea384af5c3dbf8910f` (working tree had uncommitted changes)
- Date: 2026-12-18T12:04:16.943Z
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
| 4 | Lifelike visuals | 14.7 | FAIL | photo rubric 1.98 (8 photos), tour rubric 2.33 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent |
| 6 | Performance | 50.0 | FAIL | 3 of 6 budgets met; desktop NOT met; phone not measured (2 record(s), none counts for this build) (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **74.5** | |  |
| | Leakage scan (part of check 7) | 0 hit(s) | PASS | 2 allowlisted hit(s) |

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
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 18; before picking had opened only renders/round-18/blind/P01..P08.png, no enlargement (no round-18 or earlier render image, no reference photo file, no progress snapshot, no renders/dev image, not pairs.json, no blind key of any round); no tone statistics run before the picks; had read round-17.md (with its critic's notes and per-plate tells), round-17.picks.md, the round-17 critic's notes script, D160, D165, D170, D171, D181 to D187 describing the renders in words and figures, the render logs (path, size, sim hash), four sidecar fields (commit, tree clean, tier, backend) and the text tables of today's D171 runs; picks recorded in docs/qa/round-18.picks.md and committed (58a5aa48) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 17's words for the renders matched several pairs. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-18/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-18/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-18/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-18/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 |
| R108 | renders/round-18/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-18/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-18/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-18/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-18/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-18/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-18/tour/W03_A_t1800_colour.png | 3840 | 2.17 |
| W04 | renders/round-18/tour/W04_A_t1800_colour.png | 3840 | 2.33 |
| W05 | renders/round-18/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-18/tour/W06_B_t1800_colour.png | 3840 | 2.58 |
| W07 | renders/round-18/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-18/tour/W08_B_t1800_colour.png | 3840 | 2.42 |
| W09 | renders/round-18/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-18/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 7f9a5f2310: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at high/webgpu. Same tier and backend.

Blind test: viewer QA critic (Opus 5.5), round 18; before picking had opened only renders/round-18/blind/P01..P08.png, no enlargement (no round-18 or earlier render image, no reference photo file, no progress snapshot, no renders/dev image, not pairs.json, no blind key of any round); no tone statistics run before the picks; had read round-17.md (with its critic's notes and per-plate tells), round-17.picks.md, the round-17 critic's notes script, D160, D165, D170, D171, D181 to D187 describing the renders in words and figures, the render logs (path, size, sim hash), four sidecar fields (commit, tree clean, tier, backend) and the text tables of today's D171 runs; picks recorded in docs/qa/round-18.picks.md and committed (58a5aa48) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 17's words for the renders matched several pairs., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R004 | left | 0.92 | left | no |
| P02 | R003 | left | 0.94 | left | no |
| P03 | R112 | right | 0.96 | right | no |
| P04 | R110 | left | 0.95 | left | no |
| P05 | R002 | right | 0.9 | right | no |
| P06 | R108 | right | 0.95 | right | no |
| P07 | R111 | left | 0.96 | left | no |
| P08 | R001 | left | 0.99 | left | no |

Not met:

- photo rubric >= 3.5: 1.98
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.33
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; C4d supply effect only, C4e supply effect only (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld); not excellent

Run `2c1d4541-ab6b-4db8-adce-6dd22e83bdbc` in this invocation (commit 58a5aa485e, 149 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | running open: the plain default open (no parameters) plays at 1x within 5 s (wall) of its first view, without any input: running at 1x 12 ms after the first view (first view 2419 ms after navigation); running open: sim time advances at about real time (1x) over a sampled window, without any input: 0.997 sim ms per wall ms over 1500 ms (wall); running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported): 60 samples over 60.0 s (wall): proxies max 0, held max 0 (last 0), fading max 0 (last 0); running open: no worker-state floor discs with labels and |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.80 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.70 m (half gauge 0.15 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.651; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state): after the switch: A magneto_A, t = 32400000, start warm origin 32400000 (State A warm-up 32400000 ms from the scenario); units drawn 47, sim window in process 47 at t = 32400000, 29 men, chain dogs 0, workers drawn 29; back to magneto_B at t = 28800000; state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 147; panel shows the State A report: 118 panel figures equal the sim's KpiReport; wo |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"station","id":"magneto.B.s05"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time29.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 91.9 % / 61.9 %; operations completed 26 / 27; real click on a man selects a worker: w3; worker inspector |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-parts-stock-magneto.B.s07.trough.magnet_support.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 9b41eb0832d0e68a vs 4f9e471805301c82; KPI panel differs from the no-change run after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 2 at t0 = 63.0 min; set-up: no order on the way at t0 (the delivery change acts on the next order): 0 on order at t0; set-up: t0 equals the headless protocol's t0 (exact steps, seed 1): browser t0 3780000 ms, headless 3780000 ms; sim accepted the command: ok; simulation state diverges from the no-change run: ed4be811f6d19603 vs 7faa3bf2169767e8; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magn |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | warm start: the scrub minimum is the warm start point (scrubbing does not go before it): at open: scrub.minMs 28800000, slider min 28800000; at t = 29178300: scrub.minMs 28800000, slider min 28800000; scrub to 28200000 ms gave t = 28800000 (warm start 28800000 ms; state equals the open); warm start: reset returns to the warm start point (end of the warm-up, same state as the open): reset from t = 29166100: t = 28800000, start warm origin 28800000 (warm start 28800000 ms); state hash 07e0745283df9ef0 / open 07e0745283df9ef0; warm start: "Start of shift (empty line)" returns to t = 0 (origin 0): |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | warm start: the KPI long column starts at the end of the warm-up ("measuring…" at open, then a window from the origin): at open: t = 28800000, start warm origin 28800000 (warm-up 28800000 ms from the scenario), kpi-total-head data-measuring "60000", long-column cell "measuring… 1:00", data-total "", report window none; at t = 29178300: report window 28800000-29178300, units 15 (headless seed 1: 15 since the origin, 1081 since t = 0), data-measuring ""; running open: the KPI long column leaves "measuring…" on its own after its window: data-measuring "58445" ms left after the play check; resolve |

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

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 0 of 3355, max frame 83.30 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

3 of 6 budgets met; desktop NOT met; phone not measured (2 record(s), none counts for this build) (pass needs desktop met and phone loads)

Measured in this invocation (run `947e15fb-274d-4f81-9855-48a88130d308`, BUSY: peak competing load 5.59 cores, mean 1.18 (threshold 4 cores in any 5 s interval, 34 samples); run `df8cb981-f02f-42eb-817c-43ca3fa0e89f`, idle: peak competing load 1.33 cores, mean 0.85 (threshold 4 cores in any 5 s interval, 35 samples)); waited 10 s for an idle machine (competing load 1.38 cores) and re-measured once. playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 58107331 bytes.

GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak 100 %, mean 94.1 % over 35 samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: WindowServer (up to 0.49 cores, 35 interval(s)), Code Helper (up to 0.12 cores, 35 interval(s)), Finder (up to 0.11 cores, 29 interval(s)), ghostty (up to 0.11 cores, 35 interval(s)), runningboardd (up to 0.09 cores, 28 interval(s)), mediaanalysisd (up to 0.07 cores, 1 interval(s)). whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | yes | 59.88 fps | 1155 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; counted as 60: the distribution shows the 60 Hz cap (median 16.70 ms, 0.00 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | NO | 29.94 fps | mean of the slowest 1 % of 1155 frames; 99th-percentile figure 29.94 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 2.51 s | max(ready 2495, first frame 2508, world built 739) ms; 4522400 bytes before the view, minimum wire time 724 ms |
| total download streamed progressively | yes | 39180017 bytes after the first view | 4522400 bytes before the first view, 43702417 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 783 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted \| docs/qa/phone/round-17.phone.json: built at 6b4fbb40c1; 220 build input(s) changed since (assets/char/char.worker.variants.json, assets/env/env.bldg.johnR.exterior.glb, assets/env/env.bldg.johnR_fa.shafts.glb, ...): stale, not counted |
| phone runs at >= 30 fps | not measured | not measured | no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 783 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted \| docs/qa/phone/round-17.phone.json: built at 6b4fbb40c1; 220 build input(s) changed since (assets/char/char.worker.variants.json, assets/env/env.bldg.johnR.exterior.glb, assets/env/env.bldg.johnR_fa.shafts.glb, ...): stale, not counted |

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |
| docs/qa/phone/round-17.phone.json | yes | 6b4fbb40c1: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 27 | 11.1 | 1593 | 60 of 60 s | 33 | yes | Dennis, 2026-12-16T13:58:54.462Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 783 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- docs/qa/phone/round-17.phone.json: built at 6b4fbb40c1; 220 build input(s) changed since (assets/char/char.worker.variants.json, assets/env/env.bldg.johnR.exterior.glb, assets/env/env.bldg.johnR_fa.shafts.glb, ...): stale, not counted

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1155 | 59.88 | 29.94 | 29.94 | 33.40 | 525 | 1194168 |
| webgpu medium | 60x | 1032 | 59.88 | 29.94 | 29.94 | 33.40 | 509 | 1033272 |
| webgpu low | 60x | 1156 | 59.88 | 29.94 | 29.94 | 33.40 | 202 | 601831 |
| webgl2 medium | 60x | 871 | 59.88 | 13.85 | 20.04 | 150.10 | 507 | 1031240 |
| webgpu high | 1000x | 516 | 59.88 | 29.94 | 29.94 | 33.40 | 534 | 1185804 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1155 | 46 | 33.2 / 33.3 / 33.4 | 1 / 5 / 721 | 33 / 100 / 12033 | 0 | 0 | 0, 8, 18, 28, 35, 40, 45, 50, 54, 62, 68, 76, ... |
| webgpu medium | 60x | 1032 | 168 | 33.2 / 33.3 / 33.4 | 1 / 3 / 355 | 33 / 67 / 5933 | 0 | 0 | 70, 425, 427, 428, 431, 433, 434, 437, 442, 445, 448, 450, ... |
| webgpu low | 60x | 1156 | 44 | 33.2 / 33.3 / 33.4 | 1 / 5 / 119 | 33 / 100 / 2000 | 0 | 0 | 15, 23, 27, 37, 39, 43, 45, 51, 52, 60, 62, 67, ... |
| webgl2 medium | 60x | 871 | 308 | 33.2 / 33.3 / 150.1 | 1 / 2 / 44 | 33 / 50 / 750 | 0 | 0 | 0, 5, 10, 16, 22, 29, 35, 40, 45, 50, 53, 69, ... |
| webgpu high | 1000x | 516 | 84 | 33.2 / 33.3 / 33.4 | 1 / 6 / 72 | 33 / 117 / 1217 | 0 | 0 | 4, 16, 28, 40, 48, 56, 63, 70, 78, 86, 94, 102, ... |

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (129 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S334, S336, S337, S338, S343, S346, S364: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6804 numbers in world/layout/*.json: sourced 856 (12.6 %), estimate 5948 (87.4 %; 1960 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 87.4 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 540 files; 2 allowlisted hits)

Scanned: sim/, ui/, world/, assets/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 38 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, 2 entries.


Allowlisted hits (reviewed, not failing):

| File | Line | Pattern | Entry | Reason |
|---|---|---|---|---|
| assets/light/johnr_fa.lightmap.json | 1594 | `748` | 0 | False positive, reviewed by the chief architect on 2026-12-17 (D183): the value occurs only inside SHA-256 file digests (64 hex characters) that the bake writes to identify its inputs; a digest carries no model input or target. The pattern accepts the line only if every match the scan would make lies inside a complete "sha256": "<64 hex>" token, so any other occurrence on the same line (this file may be a single minified line) still fails. |
| assets/light/shop_se.lightmap.json | 1 | `748` | 1 | False positive, reviewed by the chief architect on 2026-12-17 (D183): the value occurs only inside SHA-256 file digests (64 hex characters) that the bake writes to identify its inputs; a digest carries no model input or target. The pattern accepts the line only if every match the scan would make lies inside a complete "sha256": "<64 hex>" token, so any other occurrence on the same line (this file may be a single minified line) still fails. |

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
| background_se.json | 1960 | 0 | 1960 (1960) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| chassis_B.json | 70 | 42 | 28 (0) | 0 (0) | 60.0 % | 40.0 % | 0.0 % | 40.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 11 | 0 | 11 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 401 | 211 | 190 (0) | 0 (0) | 52.6 % | 47.4 % | 0.0 % | 47.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 538 | 417 | 121 (0) | 0 (0) | 77.5 % | 22.5 % | 0.0 % | 22.5 % |
| **all** | 6804 | 856 | 5948 (1960) | 0 (0) | 12.6 % | 87.4 % | 0.0 % | 87.4 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.98
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.33
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: desktop.low1 (desktop 1 % low >= 45 fps) not met: 29.94 fps; mean of the slowest 1 % of 1155 frames; 99th-percentile figure 29.94 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 783 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted | docs/qa/phone/round-17.phone.json: built at 6b4fbb40c1; 220 build input(s) changed since (assets/char/char.worker.variants.json, assets/env/env.bldg.johnR.exterior.glb, assets/env/env.bldg.johnR_fa.shafts.glb, ...): stale, not counted
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no record counts: docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 783 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted | docs/qa/phone/round-17.phone.json: built at 6b4fbb40c1; 220 build input(s) changed since (assets/char/char.worker.variants.json, assets/env/env.bldg.johnR.exterior.glb, assets/env/env.bldg.johnR_fa.shafts.glb, ...): stale, not counted

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-18. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md`. No web request, no download, no Blender, no worktree. All scored renders are of `7f9a5f23` (head of `main` at the start; sidecars `treeClean: true`, high/webgpu; sim hashes equal round 17's, 64cb68d15d545507 State A and f28918d7f25d02ad State B). The scorer header names `58a5aa48`, my commit of the picks file (docs only). The "uncommitted changes" there are my untracked round-18 inputs, plus the chief architect's four untracked `renders/dev/fe/d171/results/p39_quiet*` folders, which were present before I started.

**Scope of the change since round 17.** Round 17 scored `8395c95b`. Between it and `7f9a5f23` are 166 commits, D172 to D187, not only light passes 36 to 38: haze along the ray (D176), crowd r32 stance, caps, faces and State B dress (D175), flash lamp clearance (D178), the D171 frontend pass (D174), the joint re-bake with the per-state near floor (D180, D184), the first-view work (D181), then D185 to D187. No `sim/` or `sim/params/` file changed. Under `scorer/`, only `scorer/leakage_allow.json` changed (D183).

**Machine (D063, D170).** On mains throughout (AC, 100 %). Swap was 0 at every reading. Only the node listener on 7265 (pid 932) was running beside me; nothing listened on 5391. I started no agent.

| When (UTC) | What | Load 1/5/15 | Free memory | Thermal |
|---|---|---|---|---|
| 11:32 | start | 2.30 / 3.27 / 6.81 | 2.3 GB | 0 |
| 11:38 | after renders: an unattributed `Python` (Homebrew 3.12) at 99 % CPU for about 90 s, not mine; load 21; I waited until load 1 was 3 or less | 21.3 → 2.86 | | 0 |
| 11:54 | before the scored run | 2.64 / 3.48 / 4.88 | 0.7 GB | 0 |
| 12:04 | after the scored run (VS Code helpers now running, not mine) | 3.92 / 3.85 / 4.33 | 7.1 GB | 1 |
| 12:05 / 12:10 | before / after D171 | 3.02 / 3.61 / 4.21; 3.65 / 4.20 / 4.42 | 7.0 / 4.7 GB | 0 / 2 |
| 12:21 to 12:28 | before and after the two repeats (each started only at load 1 ≤ 3 and thermal 0; `spotlightknowledged` and `mediaanalysisd` held the load at about 4 for 10 min before them) | 2.96 → 4.54; 2.58 → 4.79 | | 0 |

**Method, as round 17 (17 → 18).**
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px), the ten waypoints (colour, 3840 px), the critic-only colour R001, R004, R108 and the two close poses (`build/qa18/render_all.sh`, exit 0), without opening any image.
2. `npm run blind:pairs -- --round 18 --photos R001,R002,R003,R004,R108,R110,R111,R112`. I opened only `renders/round-18/blind/P01..P08.png`, with no enlargement. I wrote `docs/qa/round-18.picks.md` and committed it (58a5aa48) before opening anything else. I opened no blind key of any round.
3. `npm run check:ui -- --round 18 --skip-build --json docs/qa/round-18.ui.standalone.json`: 13/13, 0 console errors, 0 of 3,392 frames over 100 ms including loads, max 100.0 ms. Then `npm run check:photo -- --skip-build`: curve 20/20 PASS, all R001, R003 and R004 fixed points in band (0.999 to 1.037); exit 1 only for R108's stale reference, as in round 17. **I ran no standalone check 6 before the scored run.**
4. Scored the matched views on sheets of plate | round 17 | round 18 (`build/qa18/sheet_*.jpg`, scratch; the plates are reference only) and the tour on round-17-above-round-18 pairs (`build/qa18/W*_r17_r18.jpg`). Also used pixel-difference grids (`build/qa18/pdiff.log`), crops (`renders/round-18/critic/`) and tone statistics (`renders/round-18/critic/tone_stats_round18.json`, `tone_r17_r18.txt`).
5. Wrote `round-18.visual.json` and ran `npm run score -- --round` (exit 0, 11:54 to 12:04 UTC). I read the key only through the scorer's table. One scorer run was enough: the visual file existed before it, as in round 17.
6. After the scored run: D171 noise floor (`BASEPORT=5710 sh renders/dev/fe/d171/scripts/uncapped_abc.sh 4 M=7f9a5f23 N=7f9a5f23`; results moved to `renders/round-18/d171/qa18_noise/`). Then `npm run check:perf -- --skip-build --json docs/qa/round-18.perf.repeat-N.raw.json` for N = 2, 3. I did not use `--round`, so the scored raw file is untouched. These runs are not scored and not averaged.

### N1. Rounds 15 to 18, as measured

| Check | R15 | R16 | R17 | R18 (scored) | Change R17 → R18 |
|---|---|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 | 82.4 / 62.1 | 82.4 / 62.1 | **82.4 / 62.1 PASS** | 0 (no `sim/` change; CAL-08 still NOT CONVERGED, all three fitted values on bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0 | 60.4 / 0.0 | 60.4 / 0.0 | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | 99.7 | 99.7 | **99.7** | 0; State B causal arm 7.10 < 8.32 for the fourteenth round |
| 4 Visuals | 14.76 | 14.64 | 14.76 | **14.70** (photo 1.98, tour 2.33, fooled 0 of 8) | **−0.06** (W03 materials 2 → 1.5) |
| 5 Interaction | 100 | 100 | 100 | **100, not excellent** (C4d and C4e supply effect only); 0 of 3,355 frames > 100 ms, max 83.3 ms | 0 (frames: 2 of 3,440 and max 133.3 → 0 of 3,355 and max 83.3) |
| 6 Performance | 33.3 | 33.3 | 16.7 | **50.0 (3 of 6)**: both load budgets met, desktop 1 % low NOT met | **+33.3** |
| 7 Sourcing | 100 | 100 | 100 | **100**; leakage 0 hits in 540 files, 2 allowlisted | 0 |
| **Overall (builders)** | **71.69** | **71.67** | **68.91** | **74.46** | **+5.55** |

**The headline is a gain of +5.55, and all of it is check 6.** Check 6 now meets both load budgets: D181 cut the first-view bytes by 41 %, so the load guard can read the load. The desktop 1 % low budget still fails in the scored measurement, but **it is met in 3 of the 4 check 6 measurements taken today (N2).** Check 4 fell by 0.06 on one regression (N3). No other check moved.

### N2. Check 6: four measurements (S2 scored; S1 discarded by the scorer; repeats 2 and 3 not scored)

| Run | UTC | Competing cores peak / mean | Free GB (min to max) | Load 1 | 50 Mbit: ready / world built ms; guard | WebGPU high 60x: 1 % low (frames > 25 ms of all) | Medium | Low | WebGL2 medium: 1 % low (max frame ms) | High 1000x | Phone proxy 1 % low |
|---|---|---|---|---|---|---|---|---|---|---|---|
| S1, scorer's first, **discarded as BUSY** | 11:58 | **5.59** / 1.18 | 0.1 to 6.4 | 1.9 to 6.3 | 2,399 / 689; not consistent | **59.5 (0 of 1,201)** | 59.5 (0) | 59.5 (0) | 3.5 (1,533) | 30.0 (16) | 29.9 |
| **S2, scored** (re-measured 10 s after S1) | 12:01 | 1.33 / 0.85 | 1.2 to 6.1 | 3.5 to 4.8 | 2,495 / **739; consistent** (wire 724) | **29.94 (46 of 1,155)** | 29.9 (168) | **29.9 (44)** | 20.0 (150) | 29.9 (84) | 12.0 |
| Repeat 2 | 12:21 | 1.43 / 0.63 | 0.1 to 4.8 | 3.6 to 5.3 | 2,422 / 706; not consistent | **59.5 (0 of 1,200)** | 59.5 (0) | 59.5 (0) | 29.9 (66.7) | 59.5 (0) | 29.9 |
| Repeat 3 | 12:25 | 3.18 / 0.81 | 0.1 to 5.0 | 2.4 to 4.8 | 2,364 / 660; not consistent | **59.5 (0 of 1,200)** | 59.5 (0) | 59.5 (0) | 29.9 (66.7) | 59.5 (0) | 29.9 |

What the four show (measured; I have not shown the cause):
- **The desktop 1 % low budget was met in 3 of 4 runs and failed only in the scored one.** S1, the true first measurement of the session, was clean on every WebGPU tier at 60x. The scorer set it aside under its trust rule: peak competing load 5.59 cores at 100 to 115 s. At that peak `MTLCompilerService` used up to 3.49 cores, the Metal shader compiler, outside the run's process tree, during the WebGL2 part of the tour. `ANECompilerService` used up to 0.99 and `spindump` up to 0.68. The rule worked as written. The load it counted was largely the Metal compiler working for the run's own WebGL2 shaders (round 17 N9.5b proposal). **S2 started 10 s after S1 ended.** It was the only run of the four in the 30 fps state, and on every WebGPU tier, low included (round 17: low clean in 3 of 3). Its long frames come in bursts (high tier at 0 to 2.4 s, 5.1 to 6.7 s and 18.8 to 20 s; medium from 7.1 to 17.9 s; low at 0.3 to 8.0 s). That fits D160's reading ("a GPU state that our own repeated loads appear to bring on"): S2 is the only run that followed another tour with no wait. Thermal pressure read 1 at the end of the scorer.
- The 1 % low is all or nothing at this rate. The scored high tier had 46 frames over 25 ms in 1,155 (4.0 %), against 392 of 808 in round 17. That is far fewer, but any share over 1 % sets the 1 % low to about 30 fps.
- **The first-view load budget is met by 15 ms of guard margin.** With 4,522,400 bytes before the view, the minimum wire time at 50 Mbit is 724 ms. World built read 739 ms in S2 (accepted) and 689, 706 and 660 ms in the other three runs (refused: "faster than the bytes can cross the link"). Had any of the other three been scored, `load.first` would read "not measured" again. D181 recorded "consistent 3 of 3" on its branch; I see 1 of 4. Ready is 2.36 to 2.50 s in all four, well inside 8 s.
- WebGL2 medium: 3.5 / 20.0 / 29.9 / 29.9 (round 17: 2.41 / 18.94 / 12.00). S1 has a 1,533 ms frame during the `MTLCompilerService` peak. The two repeats are the best WebGL2 readings since round 16.
- Phone: **not measured; I have no phone.** A second owner record now exists (`round-17.phone.json`, Dennis, 2026-12-16, build 6b4fbb40, now 220 inputs stale). It read median 27 fps, 1 % low 11.1 and load complete 33 s on the low tier with WebGL2. The scorer lists it and does not count it. If those figures still hold, the phone fails its 30 fps budget.

**Bytes before the first view (50 Mbit, scorer's request list): 7,667,946 → 4,522,400 (−3,145,546, −41 %); requests 182 → 91.** The two pipe-end assets that round 17 found on the first-view list (`mach.bg.pipe_r112_nw_end`, `mach.bg.pipe_r112_cap`) are gone from it (D171 item 1d done). `index.js` is 1,090,837 → 1,103,660 (+12,823). The whole load is 43,702,417 bytes (−3,998), complete at 9,341 ms at 50 Mbit (round 17: 9,239). Bundle 57,084,006 → 58,107,331.

### N3. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R18 | R17 | Change | What moved (pixels changed, grey > 8) |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 21.0 %: roof band, near men's poses and faces (D175). Bottom third 4.06 → 4.11 and near field 4.27 → 4.42 times the plate |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 3.5 %, roof band |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.92 | 0 | 7.9 %: nearest man now in a dark shirt (D175); **new pale man across the bench, forearm raised over his face, white apron**, the brightest shape in the centre (`critic/R003_centre_r17_r18.jpg`) |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.17 | 0 | 25.2 %: crate stacks now near-white and perfectly regular; far end, roof and lamp domes brighter and hazier (top third 0.92 → 1.07, middle 1.11 → 1.26 times the plate) |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 | 2.08 | 0 | 7.4 %: near group re-posed; two caps stack at the group's left |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 13.3 %: men re-dressed; chute now holds pale round discs where round 17 had pale hexagons; bench as sparse |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | 14.5 %: bench men moved and re-dressed; pale near man unchanged |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.92 | 0 | 15.0 %: as R111 |
| W01 | 2.5 | 2 | 2 | 2 | 3 | 3 | 2.42 | 2.42 | 0 | pale grey sheen on mid and far floor (D187); near oil shadows lighter |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | near-floor chips gone; glazing changed (D187) |
| **W03** | 2 | **1.5** | 2 | 1.5 | 3 | 3 | **2.17** | 2.25 | **−0.08** | **oil stains and pale chips on the near floor (about 40 % of the frame) gone; clean, unworn planks** (`critic/W03_floor_r17_r18.jpg`) |
| W04 | 2.5 | 2.5 | 2.5 | 1.5 | 2 | 3 | 2.33 | 2.33 | 0 | ceiling brighter, lower contrast (D186) |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | faces and caps (D175) |
| W06 | 2.5 | 2.5 | 2.5 | 2 | 3 | 3 | 2.58 | 2.58 | 0 | stacks pale and identical; broad pale sheen mid floor |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | men re-dressed; **new clusters of near-black specks on the floor under the line** (`critic/floors_W01_W02_W07_r17_r18.jpg`) |
| W08 | 2.5 | 2.5 | 2.5 | 1.5 | 2.5 | 3 | 2.42 | 2.42 | 0 | stacks paler |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | two roof panes print as flat pale-blue rectangles (D187 broken panes) |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | men re-dressed |

Photo mean **1.98** (1.98), tour **2.33** (2.34). One half-step down, none up. As in rounds 16 and 17, I moved a score only where a named fault went or where a new one appeared and mattered at the view's scale.

**The W03 floor, checked.** Both renders were fully loaded (`loadStage` complete, 0 pending textures, all lightmaps "full"). The stain mask texture `shop_se.floor_mask.webp` is the same size and almost the same statistics as in round 17 (channel means 10.1 / 2.4 / 7.3 → 10.1 / 2.4 / 7.1). So the mask did not lose the stains. A candidate cause, **not verified**: since D180/35e, inside the line rect the floor fragment takes AO from the per-state floor-line atlas (`fAO = mix(d.ao, fl.ao, fl.w)`, `world/src/lit/lit.ts` about line 1739), and the grime model reads that AO. The same rect covers W02's near floor (chips gone) and W07's (black specks new). W01's near floor also lost most chips.

**Lighting with fresh eyes.** The ceilings are lighter and flatter (W04, W06, W09, R004), the mid and far floor carry an even pale grey sheen (W01, W06, W09), and R004's far end is brighter and hazier. These are path-trace-driven corrections (D185 to D187), and I do not judge them against the plates. A viewer sees a more evenly lit, lower-contrast hall, which is the R004 tell D160 named ("open, deep, evenly lit hall"), and it is now slightly stronger in my eye. I moved no lighting score: no view's lighting got better or worse by a half step at its scale.

**Tone against the plates** (same measure as rounds 09 to 17; render / plate median luma): mean |log2| **frame 0.343 → 0.374, top third 0.310 → 0.349**, middle 0.451 → 0.464, bottom 0.642 → 0.655, near field 0.669 → 0.686. **Further from the plates in every zone.** Closer: R004 frame 0.95 → 1.03 and top 0.92 → 1.07; R111 top 1.49 → 1.40; R112 middle 1.31 → 1.21. Further: R001 near field 4.27 → 4.42; R111 frame 2.27 → 2.36 and bottom 2.81 → 2.93; R110 bottom 1.38 → 1.46; R003 top 1.10 → 1.20; R108 top 0.65 → 0.59; R004 bottom 0.91 → 0.85. Under D082 these are not targets, but they say what a viewer sees next to the plates.

**Per plate, the strongest tells (blind pair first, then checked on the plate sheet), against round 17:**

| Plate | Pair | Tells | Against round 17 |
|---|---|---|---|
| R001 | P08 | one broad flat cap family over smooth, evenly lit faces; clean square bins with level loads; pale plank floor, low contrast | same |
| R002 | P05 | X-braced stand with a flat disc; one man in a white shirt; clean, even, empty room | same |
| R003 | P02 | men from behind in identical crossed braces at an even row of pale discs; even grey room | same in kind. The nearest man is now dark; a new pale raised-arm man stands in the centre |
| R004 | P01 | open, deep aisle under a bright sawtooth roof with a regular row of pale domed lamps; plank floor with seams in perfect perspective; separate men in pale shirts; tidy stacked cylinders | same three tells; **a fourth: the pale, perfectly regular stacks**. The roof is brighter |
| R108 | P06 | one cap family at one lean, shoulder to shoulder; clean trough; pale plank floor in perfect perspective with bright glazing | same |
| R110 | P04 | smooth figures in one cap shape standing apart; tidy bench; clean plank floor in perfect perspective | same |
| R111 | P07 | pale near man in crossed braces and apron from behind; tidy bench; even plank floor | same |
| R112 | P03 | the same pale near man; tidy bench; even grey room under a bright roof | same |

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct; fool rate 0 %, the eleventh round at 0. Mean confidence 0.946** (round 17: 0.941). Per plate, round 17 → 18: R001 0.99 → 0.99, R002 0.90 → 0.90, R003 0.93 → 0.94, **R004 0.90 → 0.92**, R108 0.94 → 0.95, R110 0.95 → 0.95, R111 0.96 → 0.96, R112 0.96 → 0.96. The R004 rise of 0.02 is at the edge of my repeatability. It comes from the pale regular stacks, which I named as a new tell in the pair. **I do not expect R004 to fool a strict viewer.**

### N5. D171 noise floor (main against itself, quiet as this machine got today)

`uncapped_abc.sh 4 M=7f9a5f23 N=7f9a5f23`, 2560 × 1440, high tier, WebGPU, uncapped, interleaved M N × 4, 12:05 to 12:10 UTC (61 to 65 min after the reboot). Thermal 0 at every probe start and 1 at every N end. Swap 0. Free memory 1.36 to 2.03 GB during the readings. Load 1 was 8.9 at the first probe, from the script's own two builds just before, then 4.8 → 3.5 → 3.6. The script ended at thermal 2.

| Build | Run means, ms | Median of means | Run medians, ms | p99, ms | R110 draws / triangles |
|---|---|---|---|---|---|
| M = 7f9a5f23 | 13.08, 13.17, 13.20, 13.25 | **13.18** | 10.9, 11.0, 11.4, 12.2 | 30.0 to 40.5 | 567 / 1,868,326 |
| N = 7f9a5f23 | 13.16, 13.16, 13.24, 13.20 | **13.18** | 10.8, 11.8, 12.1, 11.9 | 29.9 to 36.4 | 567 / 1,868,326 |

- **The means did not split into two levels in my run.** All 8 lie in 13.08 to 13.25 ms (a spread of 0.17 ms), and M − N in the median of means is 0.00 ms. Run medians spread more (10.8 to 12.2). So on this run's evidence, a D171 delta under about 0.2 ms in the mean is noise, and a median comparison needs more rounds.
- **The main build reads 13.18 ms, under the 13.5 ms limit, with 0.32 ms headroom** (D187 estimated about 0.2 ms).
- **Today's 15.0 ms level, from the chief architect's four runs** (`renders/dev/fe/d171/results/p39_quiet*`; my tabulation by probe time is in `renders/round-18/d171/levels_today.txt`). The 15 ms level is **one stretch of time, not a per-run or per-build effect**. Every probe from 11:16:19 to 11:28:33 UTC read 14.86 to 15.62 ms on both builds, except one at 11:16:54 (13.38). Every probe before (11:15 to 11:16) and after (11:29 to 11:31, and my 12:06 to 12:10) read 12.92 to 13.84 ms. The switch back happened between two probes 38 s apart (15.21 at 11:28:33 → 13.15 at 11:29:11).
  - **What coincides:** the time since boot (the machine had been up about 11 to 24 minutes in that stretch, judging by `uptime` at 11:32 = 27 min). In the same seconds as the switch back, free memory before the probe fell from about 4.85 to 3.2 to 3.6 GB. Inside a probe, the 15 ms runs have the same median frame (11.6 to 12.6 ms) but **twice the long frames: 22 to 25 % of frames over 25 ms, against 10 to 17 %**, and a higher p75 (17 to 25 ms against 14.4 to 16.4).
  - **What does not separate them:** load (15 ms runs at 2.1 to 6.7, 13 ms runs at 2.8 to 8.9), free memory at the reading (15 ms runs at 1.5 to 2.5 GB, 13 ms runs at 0.08 to 1.8 GB), and thermal (1 at the end of probes in both levels).
  - **Reading (hypothesis, not shown):** post-boot background work that took GPU or compositor time for about 12 minutes. The logged fields cannot name it. Practical rule from this: **do not take a D171 figure in the first 30 minutes after a boot,** and keep M against M as the noise floor in every D171 run.

### N6. Everything that is worse than round 17

- **Check 4: 14.76 → 14.70.** W03 materials 2 → 1.5: near-floor oil stains and chips gone (N3).
- **New floor faults inside the line rect:** chips gone at W02 and W03, oil shadows lighter at W01, **black speck clusters at W07**. One candidate cause (floor-line AO into the grime model), not verified.
- **Tone further from the plates in every zone** (frame 0.343 → 0.374, top 0.310 → 0.349). R001 near field 4.42 times the plate; R111 bottom 2.93.
- **New tells:** the pale, perfectly regular crate stacks (R004 pair, W06, W08), and the pale raised-arm man at R003.
- **Check 6, scored run only:** all three WebGPU tiers in the 30 fps state, low included (new); phone proxy 1 % low 12.0 (the other three runs: 29.9).
- **The first-view budget is fragile:** guard consistent in 1 of 4 measurements, with a 15 ms margin.
- **`index.js` +12,823 bytes** before the first view; bundle +1.02 MB.
- **Unchanged:** check 1 at neutral pace 60.4 / 0.0; check 3's State B arm (fourteenth round); fool rate 0 (eleventh round); R108's stale fixed points; phone not counted; 8 of 20 reference photos.

**Gains:**
- **Check 6: 16.7 → 50.0; overall 68.91 → 74.46.** First view in 2.51 s with 4,522,400 bytes (−41 %), both load budgets met; the pipe-end assets are off the first-view list.
- Desktop 1 % low met in 3 of 4 measurements (round 17: 0 of 3).
- WebGL2 medium in both repeats 29.9 with max frame 66.7 ms (round 17: 2.4 to 18.9 with frames to 1.7 s).
- Check 5: 0 frames over 100 ms in both UI runs today (scored 0 of 3,355, max 83.3 ms; round 17 scored 2 of 3,440, max 133.3).
- D171: main at 13.18 ms on a quiet machine, under 13.5.
- R003's brightest shape (the pale near man from behind) is gone; R004's frame tone is closer to the plate.

### N7. Where check 4's points go, ranked

Check 4 = mean(R, F) = mean(29.4, 0) = 14.70; R = 100 × (rubric 2.176 − 1) / 4 over 18 images.

| Rank | Cause | Measured | Cost (points of 100) |
|---|---|---|---|
| 1 | **Fool rate 0 %** (8 of 8, mean confidence 0.946, eleventh round at 0) | F = 0 | up to 50 (10 % = +12.5) |
| 2 | **People** (photo 1.63, tour 1.70): one cap family and lean (R001, R108, R110); pale near man in crossed braces from behind (R111, R112); smooth mask faces; W02's shared trunk; **shoes shaped like bare feet with toes in close views (W02, W07; present in round 17 too, not noted before)** | 1.67 | 3.8 |
| 3 | **Materials** (photo 1.63, tour 2.10): clean, bright plank floors (R001 near field 4.42 times the plate); **near-floor wear lost in the line rect (W03)**; pale regular stacks | 1.89 | 3.3 |
| 4 | **Lighting** (photo 1.81, tour 2.30): deep vistas evenly lit and now lower in contrast; R001 and R111 too bright | 2.08 | 3.0 |
| 5 | **Geometry** (photo 1.88, tour 2.45): regular empty roof grid; R004's open deep aisle | 2.19 | 2.7 |
| 6 | **Props** (photo 1.94, tour 2.45): tidy, sparse benches against the plates' tangles | 2.22 | 2.7 |
| 7 | Period | 3.00 | 1.0 |
| - | 8 of 20 reference photos | gate | blocks a pass whatever the score |

Check 4 over seven rounds: 14.35, 14.47, 14.58, 14.76, 14.64, 14.76, **14.70**. Repeatability is not measured (no blind re-score); my estimate stays about ±0.2. **Verdict: flat.** About 15 merges since round 17 aimed at physical correctness against the path trace. They moved tells and tone, not one pick.

### N8. Guardrails and scorer coverage

1. **Leakage: 0 hits in 540 files and 2 allowlisted, as D183 requires.** Both allowlisted entries are SHA-256 lines in `assets/light/johnr_fa.lightmap.json` and `assets/light/shop_se.lightmap.json` (value "748"), and the allowlist pattern accepts only matches inside a whole `"sha256": "<64 hex>"` token. I also grepped every added line under `sim/`, `world/`, `ui/` and `assets/` since `8395c95b` for the magneto targets and the public chassis figures 728, 748, 1212 and 93, with hex neighbours excluded: no hit. `sim/` and `sim/params/` are unchanged since round 17. This is not a slice 2 leakage check.
2. **Tuned inputs: none toward a KPI, and none toward a plate that I found.** Inputs set against a reference image are all set against our own path trace, which D082 allows. Recorded so the judge can see them:
   - the column filter's per-asset normal threshold 0.65 (`world/lighting/shop_se.json` `denoiseFilter.inst.normalCosByAsset`), chosen after per-texel comparison with the path trace (D187 item 2);
   - the floor reflection table, built as the path-traced panorama minus the runtime's own SH specular, so it corrects toward the path trace by construction (D187 item 1);
   - D175's outfit weights, "moved toward the plates' sourced proportions". D175 ruled this admissible: a historical fact (what men wore), applied globally through a hash. I agree, with one caveat. The proportions were read from the same eight plates the blind test uses, so they are not independent of the scored views.
3. **Unsourced, outside check 7's reach (unchanged):** check 7 does not count `world/lighting/` or `world/materials/`. New values there carry reasons but no `docs/sources.md` id: the flash clearance 0.30 m (estimate, reasoned, set before any render, D178); the bake sample counts (set from texel noise); the floor-line edge blend 2 ft. `maxRatio = 10` (D115) still has no source entry.
4. **Records against measurement:**
   - D181 "load guard consistent 3 of 3": 1 of 4 today, with a 15 ms margin (N2).
   - D187 "headroom to 13.5 is now about 0.2 ms": 0.32 ms on today's quiet M against M (N5).
   - D187 first view 4,522,398 B against 4,522,400 here: consistent.
   - D175 "the pale near man in crossed braces at R003 ... is now in a dark shirt": confirmed; a new pale man appears in the centre.
5. **Scorer readings (proposals only, for Dennis):**
   - (a) **The busy rule discarded the session's first, clean measurement because the Metal shader compiler (`MTLCompilerService`, 3.49 cores) and `ANECompilerService` ran outside the run's process tree during the run's own WebGL2 pass.** It then re-measured after only 10 s on a warm GPU and got the 30 fps state. Proposals: count `MTLCompilerService` as the run's own load (repeats round 17 N9.5b), and before a re-measure wait for thermal pressure 0 and a fixed cool-down, as `uncapped_abc.sh` does. Under the present rule the scored figure is correct.
   - (b) The load guard compares wire time with `worldBuiltMs`. At 4.5 MB the margin is about 15 ms, so `load.first` flips between met and "not measured" run to run.
   - (c) As round 17: score check 6 on the median of three same-session runs. Today that would read 4 of 6 if the median run stood in for all budgets; I do not claim it.
   - (d) `check_perf --round` after the scorer would overwrite the scored raw file (avoided).

### N9. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B causal arm below noise |
| 4 | **FAIL** | photo 1.98, tour 2.33, fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13; not excellent (C4d and C4e supply effect only) |
| 6 | **FAIL** | desktop 1 % low 29.94 in the scored run (59.5 in the other three); phone not measured |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate.** Check 6 is now one budget (the desktop 1 % low in the scored run) plus the phone away from passing on the desktop side. Check 4 is unchanged in kind.

### N10. Highest-value fixes per role (ranked)

**Chief architect**
1. **Phone run on the current build.** It is now the gate item for check 6's pass, and the only phone record of this month (Dec 16) read 27 fps median, 11.1 1 % low and a 33 s load on the low tier.
2. Take the check 6 scorer proposals N8.5 (a) and (b) to Dennis. Today the scored figure turned on which of two back-to-back runs the trust rule kept, and the first-view budget turned on 15 ms.
3. Before the next floor or lighting merge, open W03 and W07 at full size. The floor-line path (D180/35e) appears to have removed near-floor wear and added black specks inside the line rect, and no merge pair showed it. D137's rule (open every scored camera) covers the plates, not the tour.
4. D171 practice: do not measure in the first 30 minutes after a boot; include M against M in each run (N5).

**Lighting and materials**
1. **Near-floor grime inside the line rect:** W03 oil stains and chips gone, W02 chips gone, W07 near-black speck clusters. Check whether `fl.ao` from the floor-line atlas now drives the grime model (`lit.ts` about line 1739) and restore round 17's wear without new specks.
2. The pale, perfectly regular crate stacks (R004 pair tell, W06, W08): read their albedo and baked light against the path trace, and see whether the re-bake made them too uniform.
3. R001 near field 4.42 and R111 bottom 2.93 times the plate, both further this round. D187 holds R001 near floor 1.19 of the path trace as open; pass 40's reflection occlusion is the planned fix.

**Frontend / performance**
1. Find what puts a run that follows another tour within 10 s into the 30 fps state on every WebGPU tier, low included (S2). Log thermal pressure and GPU clock state per run if readable, and test a cool-down before the second run.
2. First-view guard margin: 15 ms. Either shave first-view bytes further (a 0.5 MB cut gives about 80 ms of margin) or take the guard reading to Dennis.
3. Phone proxy 1 % low 12.0 in the scored run (29.9 in the others); the owner's phone record read 11.1. Look at the low tier on WebGL2 under 4x CPU throttle.

**Crowd builder**
1. The pale near man in crossed braces from behind at R111 and R112 (two blind picks, unchanged).
2. **Shoes shaped like bare feet with toes in close views (W02, W07).** This is a period and people fault; I had not noted it before.
3. R003's new pale raised-arm man across the bench (forearm across his face): check that pose against the clip and the plate.

**Machinery / environment**
1. Bench density at R110, R111, R112 and R003: still tidy and sparse against the plates' tangles.
2. Stack regularity (R004, W06, W08): identical heights and spacing.
3. W09's flat pale-blue panes: confirm they are the intended broken-pane straight share and not a flat material.

### N11. What I did not finish or could not verify

- **Phone:** I have no device; not measured.
- **Cause of the W03 floor change:** I named one candidate and did not verify it in code or by a debug render.
- **Cause of the 15 ms level and of the scored run's 30 fps state:** coincidences only (N2, N5). The logged fields do not name a cause.
- **The unattributed `Python` process at 11:37** (99 % CPU, about 90 s, load 21): gone before I could read its command line. It ran after my renders and before any perf measurement.
- **The repeatability of my rubric** is estimated, not measured. One critic, one scale; a move of 0.06 is inside drift.
- **The John R room (slice 2):** not rendered this round.
- **Blindness:** as stated in the picks file. I had read round 17's words for each render and D175 to D187's descriptions.

Rough token use for this round: about 160k (Opus 5.5).
