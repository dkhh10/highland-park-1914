# QA round 06: scorer output

- Commit: `996700cfc2f11bf85662e9d314054b7b6b657b7e` (working tree had uncommitted changes)
- Date: 2026-12-10T03:12:00.411Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score -- --round` (scorer v0.4). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged". `worker.both.variability.spread` = 0.5 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged". `worker.both.allowance.share` = 0 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 77.0 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 99.7 | PASS | 1 failure line(s), see below |
| 4 | Lifelike visuals | 13.3 | FAIL | photo rubric 1.90 (5 photos), tour rubric 2.14 (10 waypoints), fool rate 0.0 %; FLAG: 5 < 20 reference photos |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; not excellent |
| 6 | Performance | 33.3 | FAIL | 2 of 6 budgets met; desktop NOT met; phone not measured (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **70.5** | |  |
| | Leakage scan (part of check 7) | 0 hit(s) | PASS | 0 allowlisted hit(s) |

## Check 1: historical fit

Average 77.0, minimum 55.3. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.

| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |
|---|---|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 1484.00..1490.00 | 2.38 | 25.2 % | 62.1 |  |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 min | 10.53 | 10.51..10.55 | 0.02 | 20.0 % | 74.9 |  |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 s | 21.79 | 21.74..21.83 | 0.03 | 20.1 % | 74.7 |  |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 units per 8-h shift | 1044.60 | 1037.00..1055.00 | 5.04 | 21.8 % | 70.6 |  |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 min | 6.43 | 6.37..6.48 | 0.03 | 27.9 % | 55.3 |  |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 s | 27.57 | 27.30..27.77 | 0.13 | 27.8 % | 55.4 |  |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 units per 8-h shift | 1172.10 | 1170.00..1173.00 | 1.10 | 0.2 % | 100.0 |  |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 min | 7.37 | 7.37..7.38 | 0.01 | 0.3 % | 100.0 |  |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 s | 24.57 | 24.55..24.62 | 0.02 | 0.3 % | 100.0 |  |

**magneto_A** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.66 min, p90 17.18 min, WIP 45.87, workers assigned 29, bottleneck magneto.A.st20.

**magneto_B** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 18.38 min, p90 18.95 min, WIP 40.00, workers assigned 14, bottleneck magneto.B.s10.

**magneto_B_early** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.38 min, p90 16.39 min, WIP 40.00, workers assigned 18, bottleneck magneto.B_early.s07.

Where the paid time goes in the measured shift (share of assigned worker-time over all stations, mean over seeds; reported, not scored):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1044.6 | 79.2 % | 0.0 % | 20.8 % | 0.0 % | 0.0 % | 624.7 | 11.0 % | 2155.5 | magneto.B.s10 |
| magneto_B_early | 1172.1 | 70.6 % | 0.0 % | 29.4 % | 0.0 % | 0.0 % | 12.1 | 0.1 % | 268.9 | magneto.B_early.s07 |

### Information, not scored: check 1 at neutral pace

The same protocol and formula with the worker pace factor at 1.00 (operation times as the tables state them; fitted value 0.75), spread and allowance as fitted. Average 54.2, minimum 0.0: would FAIL the check-1 rule. Shows how much of check 1 the fitted pace carries.

| Target | Scenario | KPI | Target value | Sim mean at pace 1.0 | Deviation | Score |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 | 1115.50 | 6.1 % | 100.0 |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 | 14.04 | 6.6 % | 100.0 |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 | 29.05 | 6.5 % | 100.0 |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 | 783.10 | 41.3 % | 21.6 |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 | 8.58 | 70.6 % | 0.0 |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 | 36.78 | 70.5 % | 0.0 |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 | 903.00 | 23.1 % | 67.1 |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 | 9.57 | 30.2 % | 49.5 |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 | 31.90 | 30.1 % | 49.7 |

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
| magneto_A | 1 | 8 of 8 | yes | 1094192 / 1094192 (same digest) | yes |
| magneto_B | 1 | 8 of 8 | yes | 206658 / 206658 (same digest) | yes |
| magneto_B_early | 1 | 8 of 8 | yes | 262782 / 262782 (same digest) | yes |

Causal arm of the bottleneck subtest (QA round 04 C7): relieve the bottleneck the detector names (seed 1) and compare mean units per shift over all seeds (common random numbers). It counts as one more prediction on lines that are not transport-capped; a paced line whose mean output reaches 99 % of the chain's slot rate (shift x speed / pitch) is transport-capped and reported here only. v0.4 (QA round 05 N4.7): "raised" needs a gain above run-to-run noise, the larger seed-to-seed standard deviation of units per shift of the base and the relieved runs.

| Scenario | Named bottleneck | Relief | Chain cap (units/shift) | Capped | Units/shift before | After relief | Gain | Noise threshold (seed SD) | Raised | Counted |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | magneto.A.st20 (station) | operations of magneto.A.st20 at 1/1.5 of their time | no chain | no | 1487.10 | 1514.50 | 27.40 | 3.24 | yes | yes |
| magneto_B | magneto.B.s10 (station) | operations of magneto.B.s10 at 1/1.5 of their time | 1173.3 (magneto.B.line) | no | 1044.60 | 1050.10 | 5.50 | 6.40 | NO | yes |
| magneto_B_early | magneto.B_early.s07 (station) | operations of magneto.B_early.s07 at 1/1.5 of their time | 1173.3 (magneto.B.line) | yes | 1172.10 | 1173.30 | 1.20 | 1.10 | yes | no (reported separately) |

Failures:

- magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1044.60 -> 1050.10 units per shift (gain 5.50, noise threshold 6.40 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line

## Check 4: Lifelike visuals

photo rubric 1.90 (5 photos), tour rubric 2.14 (10 waypoints), fool rate 0.0 %; FLAG: 5 < 20 reference photos

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.90 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.14 |
| fool rate >= 10 % | NO | 0.0 % (0 of 5) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 06; before picking had opened only renders/round-06/blind/P01..P05.png (no round-06 render, no reference photo file, no progress snapshot, no round-05 file, not the key); picks recorded in docs/qa/round-06.picks.md before any other file was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 5 scored; 5 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-06/R001_A_t1800_photo1914.png | 2.5 | 2 | 2 | 2 | 2 | 3 | 2.25 |
| R108 | renders/round-06/R108_A_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2 | 3 | 2.08 |
| R003 | renders/round-06/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R004 | renders/round-06/R004_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.83 |
| R006 | renders/round-06/R006_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 1 | 1 | 2.5 | 1.58 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-06/tour/W01_A_t1800_colour.png | 3840 | 2.33 |
| W02 | renders/round-06/tour/W02_A_t1800_colour.png | 3840 | 1.75 |
| W03 | renders/round-06/tour/W03_A_t1800_colour.png | 3840 | 1.83 |
| W04 | renders/round-06/tour/W04_A_t1800_colour.png | 3840 | 2.33 |
| W05 | renders/round-06/tour/W05_A_t1800_colour.png | 3840 | 2.25 |
| W06 | renders/round-06/tour/W06_B_t1800_colour.png | 3840 | 2.33 |
| W07 | renders/round-06/tour/W07_B_t1800_colour.png | 3840 | 2.33 |
| W08 | renders/round-06/tour/W08_B_t1800_colour.png | 3840 | 2.33 |
| W09 | renders/round-06/tour/W09_B_t1800_colour.png | 3840 | 1.83 |
| W10 | renders/round-06/tour/W10_B_t1800_colour.png | 3840 | 2.08 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-10, after viewing renders of all ten waypoints at commit beb55af. 10 waypoints, bounding box X 520-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.8 %; waypoints inside the slice box 7 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 996700cfc2: 15.

Blind test: viewer QA critic (Opus 5.5), round 06; before picking had opened only renders/round-06/blind/P01..P05.png (no round-06 render, no reference photo file, no progress snapshot, no round-05 file, not the key); picks recorded in docs/qa/round-06.picks.md before any other file was opened. Knowledge of the famous R001 NARA image from training cannot be excluded., blind; fooled 0 of 5.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R006 | left | 0.9 | left | no |
| P02 | R003 | left | 0.92 | left | no |
| P03 | R001 | right | 0.97 | right | no |
| P04 | R004 | right | 0.85 | right | no |
| P05 | R108 | right | 0.93 | right | no |

Not met:

- photo rubric >= 3.5: 1.90
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.14
- fool rate >= 10 %: 0.0 % (0 of 5)
- at least 20 reference photos scored (checklist 4): 5 scored; 5 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

13 of 13 capabilities pass; not excellent

Run `b18ded4b-df37-4e33-8bca-84bcce4beb39` in this invocation (commit 996700cfc2, 56 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | units drawn = units in process (sim ledger): drawn 29, sim in process 29; workers drawn: 14 workers drawn; a unit moved along the line in 1 simulated minute: unit 0 moved 1.118 m; chain dogs drawn from the sim odometer: 80 dogs; units drawn at their build stage (stage table, op.end events): 7 stages for 31 of 31 units; sprockets turn with the simulated chain: angles 0.91,0.91,0.91,0.91,1.16,1.16 -> 0.27,0.27,0.27,0.27,1.97,1.97; flywheel stock drawn on the skids = sim buffer level: 39 drawn, buffer level 39 |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.79 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.71 m (half gauge 0.16 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.66; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 147; panel shows the State A report: 118 panel figures equal the sim's KpiReport; world rebuilt for the hand-pushed line (no chain dogs): dogs 0, workers 29; switch back to B: magneto_B |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time33.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 96.9 % / 66.0 %; operations completed 24 / 26; real click on a man selects a worker: w3; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total …; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 351c090dd6bf429b vs 8aa2c2b15950d3a3; KPI panel differs from the no-change run after 2 min: changed: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | set-up: tray nearly empty at t0: tray level 3 at t0 = 66.7 min; sim accepted the command: ok; simulation state diverges from the no-change run: a11e3b8a3e16ac5c vs 797d3ea4bde51862; KPI panel differs from the no-change run after 2 min: changed: kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magneto.B.s01.tray.magnets.window, kpi-parts-arrived-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total; panel equals the sim's KpiReport: 87 |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":8.9916,"endM":9.906,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.to |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | paused: time holds: t = 2520000; 1x runs at about real time: 0.985 sim ms per wall ms; 1000x runs at about 1000x: 973 sim ms per wall ms; scrub moves time back: t = 3035000; scrub forward to the end restores the identical end state: 913f087ddb15562b / 913f087ddb15562b; scrubbing back twice gives the identical state: 977f214fa9895635 / 977f214fa9895635; key 5 sets 1000x: speed preset; reset returns to t = 0: t = 0; reset state equals a fresh load: c251f1ed7f1b97a7 / c251f1ed7f1b97a7 |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | figures update as time runs: 67 figures changed; panel equals the sim's KpiReport: 87 panel figures equal the sim's KpiReport; each KPI has a D001 definition tooltip: 62 rows with tooltips; utilisation per station: 14 station bars; bottleneck marked: 1 station bar(s) marked, kind station; 3D heatmap overlay on: utilisation; H cycles the heatmap: utilisation -> blocked |

KPI panel rows that changed against the no-change run after 2 simulated minutes (what-if capabilities; C4d and C4e pass on these rows, QA round 04 C5):

- C4a: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total, kpi-interval.window, kpi-interval.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.total, kpi-units.window, kpi-units.total, kpi-workers.window, kpi-workers.total, kpi-bottleneck.window, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s08.trough.magnet_support.window, kpi-parts-stock-magneto.B.s08.trough.magnet_support.total, kpi-parts-stock-magneto.B.s10.trough.magnet_clamp.window, kpi-parts-stock-magneto.B.s10.trough.magnet_clamp.total, kpi-parts-stock-magneto.B.s10.trough.clamp_screw.window, kpi-parts-stock-magneto.B.s10.trough.clamp_screw.total, kpi-parts-stock-magneto.B.rack.finished.window, kpi-parts-stock-magneto.B.rack.finished.total, kpi-parts-arrived-magneto.B.rack.finished.window, kpi-parts-arrived-magneto.B.rack.finished.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s06, kpi-station-magneto.B.s07, kpi-station-magneto.B.s08, kpi-station-magneto.B.s10, kpi-station-magneto.B.s12, kpi-station-magneto.B.s13, kpi-station-magneto.B.s14
- C4b: kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s03.trough.magnet_bolt_washer.total, kpi-station-magneto.B.s03
- C4c: kpi-throughput-hour.window, kpi-throughput-hour.total, kpi-throughput-shift.window, kpi-throughput-shift.total, kpi-labour.window, kpi-labour.total, kpi-interval.window, kpi-interval.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-lead-p90.total, kpi-units.window, kpi-units.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-parts-stock-magneto.B.s09.trough.magnet_clamp.window, kpi-parts-stock-magneto.B.s09.trough.magnet_clamp.total, kpi-parts-stock-magneto.B.s09.trough.clamp_screw.window, kpi-parts-stock-magneto.B.s09.trough.clamp_screw.total, kpi-parts-stock-magneto.B.rack.finished.window, kpi-parts-stock-magneto.B.rack.finished.total, kpi-parts-arrived-magneto.B.rack.finished.window, kpi-parts-arrived-magneto.B.rack.finished.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s04, kpi-station-magneto.B.s05, kpi-station-magneto.B.s06, kpi-station-magneto.B.s07, kpi-station-magneto.B.s09, kpi-station-magneto.B.s12, kpi-station-magneto.B.s13, kpi-station-magneto.B.s14
- C4d: kpi-bottleneck.total, kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01
- C4e: kpi-parts-stock-magneto.B.s01.tray.magnets.window, kpi-parts-stock-magneto.B.s01.tray.magnets.total, kpi-parts-arrived-magneto.B.s01.tray.magnets.window, kpi-parts-arrived-magneto.B.s01.tray.magnets.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt.total, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.window, kpi-parts-stock-magneto.B.s01.trough.magnet_bolt_washer.total, kpi-waitPartMin.window, kpi-waitPartMin.total, kpi-station-magneto.B.s01
- C4f: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.total, kpi-parts-stock-magneto.B.s08.trough.magnet_support.window, kpi-parts-stock-magneto.B.s08.trough.magnet_support.total, kpi-station-magneto.B.s08, kpi-station-magneto.B.new1

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 16 of 3022, max frame 320.20 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

2 of 6 budgets met; desktop NOT met; phone not measured (pass needs desktop met and phone loads)

Measured in this invocation (run `a7d14f65-87ea-4726-8875-96b8271d9d6b`, idle: peak competing load 3.54 cores, mean 2.90 (threshold 4 cores in any 5 s interval, 36 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 46310410 bytes.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | NO | 58.14 fps | 1148 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x |
| desktop 1 % low >= 45 fps | NO | 42.98 fps | mean of the slowest 1 % of 1148 frames; 99th-percentile figure 45.66 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.58 s | max(ready 263, first frame 264, world built 583) ms; 2474155 bytes before the view, minimum wire time 396 ms |
| total download streamed progressively | yes | 39554452 bytes after the first view | 2474155 bytes before the first view, 42028607 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no phone device available; an emulated device is not a phone measurement |
| phone runs at >= 30 fps | not measured | not measured | no phone device available; an emulated device is not a phone measurement |

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1148 | 58.14 | 42.98 | 45.66 | 33.10 | 280 | 715573 |
| webgpu medium | 60x | 1201 | 59.88 | 51.65 | 54.05 | 27.80 | 256 | 642077 |
| webgpu low | 60x | 1200 | 59.88 | 51.50 | 53.19 | 23.80 | 99 | 329099 |
| webgl2 medium | 60x | 1200 | 59.88 | 50.40 | 53.76 | 29.80 | 252 | 641261 |
| webgpu high | 1000x | 574 | 58.48 | 40.49 | 43.29 | 31.60 | 283 | 743116 |

Hitches per run (raw report for the frontend, not a budget): frames over 25 ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).

| Run | Speed | Frames | Hitches (> 25 ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |
|---|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1148 | 1 | 33.1 / 33.1 / 33.1 | n/a | n/a | 0 | 22 | 953 |
| webgpu medium | 60x | 1201 | 1 | 27.8 / 27.8 / 27.8 | n/a | n/a | 1 | 13 | 1148 |
| webgpu low | 60x | 1200 | 0 | n/a | n/a | n/a | 0 | 105 |  |
| webgl2 medium | 60x | 1200 | 1 | 29.8 / 29.8 / 29.8 | n/a | n/a | 1 | 53 | 1152 |
| webgpu high | 1000x | 574 | 1 | 31.6 / 31.6 / 31.6 | n/a | n/a | 0 | 26 | 497 |

## Check 7: sourcing

Items passing: 615 of 615 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 390 of 390 name a source id that resolves in docs/sources.md (66 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 373 entries (sourced 138, gap 72, derived 9, estimate 151, fitted 3); estimate share 50.2 % of valued entries, derived 3.0 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_bothsides.json: 89 of 89 sources resolve.
- World layout values (information only, not part of the score): 2088 numbers in world/layout/*.json, estimate share 36.7 % (per file in the diagnostics section).

### Leakage scan: PASS (0 hit(s) in 253 files; 0 allowlisted hits)

Scanned: sim/, ui/, world/, assets/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 38 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, 0 entries.


Fitted values (D007 d): `worker.both.pace.factor` = 0.75 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.variability.spread` = 0.5 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.allowance.share` = 0 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d).

## Sensitivity (information only, not scored)

Declared alternatives (scenario field `sensitivity`, tables under sim/params/sensitivity/), run with the check-1 protocol (seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; warm-up shift, one measured shift). Never part of any score; the baseline is what check 1 scores.

### magneto_B: magneto_B.both_sides

Basis: D010 (b): the 1914 line worked from both sides (D009 d) is a declared sensitivity, reported next to the one-sided baseline every round; never the baseline until the S106 photographs are measured under a committed protocol.

Tables replaced: `magneto_B.json` -> `sensitivity/magneto_B_bothsides.json`.

Entries changed: 38 (`magneto.B.op_all.time_s` 407.8 -> 380; `magneto.B.st01.time_s` 29.4 -> 28.4; `magneto.B.st02.time_s` 24.1 -> 23.2; `magneto.B.st03.time_s` 24.1 -> 23.2; `magneto.B.st04.time_s` 24.1 -> 23.2; `magneto.B.st05.time_s` 33.4 -> 29.4; `magneto.B.st06.time_s` 25 -> 23; `magneto.B.st07.time_s` 19.3 -> 17.3; `magneto.B.st08.time_s` 19.3 -> 17.3; `magneto.B.st09.time_s` 36.2 -> 34.2; `magneto.B.st10.time_s` 36.2 -> 34.2; `magneto.B.st11.time_s` 36.3 -> 34.3; `magneto.B.st12.time_s` 30.7 -> 28.7; `magneto.B.st13.time_s` 34.1 -> 32.1; `magneto.B.st14.time_s` 35.6 -> 31.6; `magneto.B.stations.side_14` [1,1,1,1,1,1,1,1,1,1,1,1,1,1] -> [1,1,2,2,1,2,1,2,1,2,1,1,1,2]; `magneto.B.workers.side_of_line` "one_side" -> "both_sides"; `magneto.B_early.station.s01.time_s` 29.4 -> 28.4; `magneto.B_early.station.s02.time_s` 24.1 -> 23.2; `magneto.B_early.station.s03.time_s` 24.1 -> 23.2; ... 18 more).

| KPI | Baseline mean (min..max) | Sensitivity mean (min..max) | Target | Baseline deviation | Sensitivity deviation |
|---|---|---|---|---|---|
| units per shift | 1044.60 (1037.00..1055.00) | 1106.00 (1094.00..1119.00) | 1335 units per 8-h shift | 21.8 % | 17.2 % |
| labour min per unit | 6.43 (6.37..6.48) | 6.08 (6.01..6.14) | 5.03 min | 27.9 % | 20.8 % |
| interval (s) | 27.57 (27.30..27.77) | 26.04 (25.74..26.33) | 21.57 s | 27.8 % | 20.7 % |
| lead time mean (min) | 18.38 (18.21..18.50) | 17.35 (17.14..17.51) | no target | n/a | n/a |
| WIP mean | 40.00 (40.00..40.00) | 40.00 (40.00..40.00) | no target | n/a | n/a |

## Diagnostics (information only, not scored)

### Input consistency of paced lines (inputs only, no simulation)

Slot = pitch / speed, the time between units the chain presents. Work content = sum of the nominal operation times (pace 1) of the line's work stations. A ratio above 1 means the inputs cannot be balanced at that speed and pitch: the chain must stop, or work must leave unfinished. "At pace" multiplies by the scenario's worker pace factor (an input; see the header if it is fitted).

| Scenario | Transport | Slot (s) | Men | Work content (s/unit) | Per man (s) | Per man / slot | At pace | Largest station (s) | Largest / slot | At pace |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_B | magneto.B.line | 24.55 | 14 | 407.8 | 29.1 | 1.19 | 0.89 (x0.75) | magneto.B.s11: 36.3 (1 eff. men) | 1.48 | 1.11 |
| magneto_B_early | magneto.B.line | 24.55 | 18 | 416.7 | 23.1 | 0.94 | 0.71 (x0.75) | magneto.B_early.s07: 31.7 (1 eff. men) | 1.29 | 0.97 |

### Incomplete-work policies side by side (check-1 protocol, mean over seeds)

The scenario's own setting is marked. A policy needing structure the scenario does not declare is not available; the scorer does not invent it.

| Scenario | Policy | Units/shift | Labour min/unit | Chain stopped | Line stops | Follow events | Incomplete events | Units repaired |
|---|---|---|---|---|---|---|---|---|
| magneto_B | line_stop | 1030.9 | 6.52 | 12.2 % | 712.2 | 0.0 | 712.2 | 0.0 |
| magneto_B | follow, then line_stop (scenario) | 1044.6 | 6.43 | 11.0 % | 624.7 | 2155.5 | 624.7 | 0.0 |
| magneto_B | pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B | follow, then pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B_early | line_stop | 1164.4 | 7.42 | 0.8 % | 77.0 | 0.0 | 77.0 | 0.0 |
| magneto_B_early | follow, then line_stop (scenario) | 1172.1 | 7.37 | 0.1 % | 12.1 | 268.9 | 12.1 | 0.0 |
| magneto_B_early | pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B_early | follow, then pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |

### Estimated share of world layout values (world/layout/*.json)

Each number in a layout file counted under its nearest attribution ("source" on an enclosing object, "src" to a provenance entry, or a sibling "<key>_src"). Parameter references are covered by check 7.

| File | Numbers | Estimate | Sourced | Unattributed | Estimate share |
|---|---|---|---|---|---|
| anim_map.json | 54 | 54 | 0 | 0 | 100.0 % |
| background_se.json | 690 | 0 | 0 | 690 | 0.0 % |
| crowd_stagger.json | 7 | 7 | 0 | 0 | 100.0 % |
| dressing_se.json | 153 | 130 | 23 | 0 | 85.0 % |
| magneto_A.json | 337 | 190 | 147 | 0 | 56.4 % |
| magneto_B.json | 204 | 156 | 48 | 0 | 76.5 % |
| magneto_B_early.json | 232 | 184 | 48 | 0 | 79.3 % |
| magneto_stages.json | 0 | 0 | 0 | 0 | n/a |
| plant.json | 411 | 46 | 361 | 4 | 11.2 % |
| **all** | 2088 | 767 | 627 | 694 | 36.7 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1044.60 -> 1050.10 units per shift (gain 5.50, noise threshold 6.40 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line
- Check 4: photo rubric >= 3.5: 1.90
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.14
- Check 4: fool rate >= 10 %: 0.0 % (0 of 5)
- Check 4: at least 20 reference photos scored (checklist 4): 5 scored; 5 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 6: desktop.median (desktop median >= 60 fps (1440p)) not met: 58.14 fps; 1148 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: desktop.low1 (desktop 1 % low >= 45 fps) not met: 42.98 fps; mean of the slowest 1 % of 1148 frames; 99th-percentile figure 45.66 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no phone device available; an emulated device is not a phone measurement
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no phone device available; an emulated device is not a phone measurement

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5, high effort) on 2026-12-10. I did not edit the generated content above. I built none of the scored work and did not read `eval_private/` or any holdout file. I ran `npm run score -- --round` **once** at `996700c`. It exited 0 after 309 s, and I did not re-run it. The "uncommitted changes" flag comes only from untracked files: my picks and visual file, the blind key, `renders/round-06/` and the generated round files. `modifiedTracked` is `[]`. Check 6 called the run trustworthy (peak competing load 3.54 cores against a threshold of 4.0), so the rule gave no reason to re-run. See N6 for a caveat on that.

Order followed:
1. I opened only `renders/round-06/blind/P01..P05.png` and wrote `docs/qa/round-06.picks.md`.
2. I read CLAUDE.md, the checklist, `scorer.md` (v0.4), D011 to D018, the round-05 notes and the photo index.
3. I scored the five matched renders against plate crops of their photographs, then the ten tour renders.
4. I wrote `round-06.visual.json` and ran the scorer.
5. I opened the blind key only after the run.

### N1. Rounds 03 to 06 side by side, as measured

| Check | R03 | R04 | R05 | R06 | R05 -> R06 |
|---|---|---|---|---|---|
| 1 Historical fit (average / lowest KPI) | 82.2 / 62.1 PASS | 77.0 / 55.1 PASS | 77.0 / 55.1 PASS | 77.0 / 55.3 PASS | +0.04 / +0.2 (D018, within noise) |
| 1 at neutral pace (unscored) | (60.6, critic arithmetic) | (54.2, critic arithmetic) | 54.2 / 0.0, would FAIL | 54.2 / 0.0, would FAIL | 0 |
| 2 Holdout | judge only | judge only | judge only | judge only | - |
| 3 Causal plausibility | 100 PASS | 100 PASS | 100 PASS | **99.7 PASS** (magneto_B bottleneck 93.3) | **-0.3 regression**, from the stricter v0.4 rule, not from the model |
| 4 Visuals | 0 (no file) | 0 (no file) | 0, file refused by a scorer bug (about 11 by arithmetic) | **13.3 FAIL** (photo 1.90, tour 2.14, fool rate 0 %, 5 of 20 photos) | first accepted figure |
| 5 Interaction | 0 | 0 | 100 PASS, not excellent | 100 PASS, not excellent | 0 (ledger-only flag cleared) |
| 6 Performance | 0 | 0 | 33.3 FAIL | 33.3 FAIL | 0 (1 % low 30.5 -> 43.0, median 59.88 -> 58.14) |
| 7 Sourcing | 100 | 100 | 100, leakage line FAIL (stale entry) | 100, leakage PASS (now gates check 7) | leakage green |
| **Overall (builders)** | **47.0** | **46.2** | **68.4** | **70.5** | **+2.1** |

The +2.1 is check 4 moving from 0 (refused) to 13.3, less check 3's -0.3. No check changed its pass/fail state.

**Regressions, stated as prominently as the gains:**
- Check 3, magneto_B bottleneck subtest: 100 -> 93.3. Relieving the named bottleneck s10 gains 5.50 units per shift against a noise threshold of 6.40. In round 05 the gain was 6.40, which v0.3 counted as "raised".
- Desktop median fell from 59.88 to 58.14 fps on the high tier.
- The bundle grew from 28.8 MB to **46.3 MB (+61 %)**.
- Frames over 100 ms in the check-5 script went from 13 to 16; the largest is 320 ms.
- Estimate share of the parameter entries used by scenarios went from 71.0 % to 72.2 %.
- World-layout attribution got worse: 4 unattributed numbers became **694** (see N7). The "estimate share 36.7 %" line looks better only because of this.

### N2. Check 1, D018 and fragility

- **Scored:** 77.0 / 55.3, PASS. **At neutral pace:** 54.2 / 0.0, would FAIL, unchanged.
- CAL-04 still sits on all three bounds (pace 0.75, spread 0.5, allowance 0).
- The six informative KPIs (A and B) average **65.5**, below 70. The pass still rests on the three March 1914 scores of 100. Those only test the estimated 18 in pitch: B_early makes 1172.1 units against a chain cap of 1173.3, and the target is 1175.
- **The pass is as fragile as in rounds 04 and 05.** Nothing has changed that would make it less so.

**Effect of D018 (State B zones at an even 47 in pitch) on each State B KPI, round 05 -> round 06** (mean over seeds 1 to 10; seed SD of units is 5.04):

| KPI (magneto_B) | R05 | R06 | Change | Check-1 score R05 -> R06 |
|---|---|---|---|---|
| Units per shift | 1044.20 | 1044.60 | +0.40 (+0.04 %) | 70.5 -> 70.6 |
| Labour min per unit | 6.44 | 6.43 | -0.01 | 55.1 -> 55.3 |
| Interval (s) | 27.58 | 27.57 | -0.01 | 55.3 -> 55.4 |
| Lead time mean / p90 (min) | 18.42 / 19.00 | 18.38 / 18.95 | -0.04 / -0.05 | not scored |
| WIP | 40.09 | 40.00 | -0.09 | not scored |
| Line stops / follow events | 627.5 / 2159.2 | 624.7 / 2155.5 | -2.8 / -3.7 | not scored |
| Chain stopped | 11.0 % | 11.0 % | 0 | not scored |
| Units at neutral pace | 782.9 | 783.1 | +0.2 | 21.6 -> 21.6 |
| Both-sides sensitivity, units | 1106.0 | 1106.0 | 0 | not scored |

**Verification that D018 is what it claims.**
- **Inputs.** Commit `9ad37a8` adds one input, `magneto.B.station.zone_pitch` = 47 in (kind `derived`, confidence low). Its derivation checks out: (720 - 72 - 36) / 13 = 47.08. It adds an optional `pitch` to the scenario loader and moves the State B layout. Station count, grouping, operation times, calibration bounds and the CAL-04 values are unchanged. `git diff ae6d65f..HEAD` shows no change to `worker_performance.json`, `scorer/targets.json` or `leakage_patterns.json`.
- **Timing.** The historian note `docs/research/magneto_B_station_extent.md` says it was written without targets or KPIs, and that both options were chosen on layout evidence (R004, the op29 "remove to rack" station 10 to 17 ft from the racks). The decision was committed (`33958ab`, 01:44) before the scenario change (`9ad37a8`, 01:51).
- **Effect.** It moved no State B KPI materially: every change is well inside one seed SD. magneto_A and magneto_B_early are identical to the unit with round 05, which also confirms D016 item 4 (the v0.5 stocks do not bind in the base case). So the B delta can be attributed to D018. I did not run the sim with D018 reverted to isolate it.
- **Verdict.** On this evidence D018 was not a way to move a KPI. If it had been meant as one, it failed.
- **Residual risk.** Spreading the zones leaves 11 in of free chain between them, inside the 18 in follow tolerance. Anyone who knows the engine could predict that this cuts interference between neighbours, which would help the under-producing State B. The measured effect is nil, so the point is moot this round. Rejected option B (46 in zones), which lengthens each man's working window, would have been the real lever. It was rejected, and that rejection is on record.

### N3. Check 3, including the noise rule

- All subtests are 100 except magneto_B bottleneck at **93.3**. The check passes (every subtest at 90 or more) but is not excellent.
- The causal arm on magneto_B fails the v0.4 noise rule. Relieving s10 by a third raises output from 1044.6 to 1050.1 units (gain 5.50 against a threshold of 6.40, the larger per-seed SD).
- **Reading:** on the State B line the detector names a station whose relief barely matters. The loss is about 625 line stops spread over all stations. So the "bottleneck" in the UI and heatmap for State B is not the station that limits the line. That bears on capability 4 ("the bottleneck moves") for State B.
- The noise rule compares the mean gain with the per-seed SD, not with the standard error of the paired (common random numbers) difference. That is stricter than a statistical test, so it may reject a real but small effect. It is conservative and cannot let a builder pass.
- On magneto_A the arm holds clearly (+27.4 against 3.24). magneto_B_early is chain-capped and reported only (gain 1.2).
- **Supply arms** (v0.5 stocks, all counted, all hold): a stock at capacity 0 gives 0 units; reorder delay x4 cuts A 1489 -> 703 and B 1045 -> 581; removal every 30 min cuts output to 320-360.
- **Finding:** the reorder-delay arm states demand during the new delay over the reorder point as 3.31 (A), 2.61 (B) and 2.93 (B_early). Dividing by the x4 factor, a delay only about 1.2 to 1.5 times the estimated one would make the base case supply-limited (D016 says 25 % for A). The stock inputs (`magneto_stocks.json`, mostly estimates) are therefore close to becoming KPI-relevant. Once they bind, they are a new place where an estimate could be tuned. Any change to them should be treated like an operation-time change: evidence first, a D-entry, then a fresh calibration round.
- Little's law, conservation (ledger with `returned`), monotonicity and determinism are all 100. Parity is identical in Chromium and WebKit (cached webkit-2359; playwright-core expects 2388, as in round 05).

### N4. Check 4: figures, scored and not scored

- **Photo rubric** (5 matched cameras):

  | Photo | Mean | Round 05 |
  |---|---|---|
  | R001 | 2.25 | 2.00 |
  | R108 | 2.08 | 2.08 |
  | R003 | 1.75 | 1.67 |
  | R004 | 1.83 | 1.75 |
  | R006 | 1.58 | 1.33 |
  | **Mean** | **1.90** | 1.77 |

  Pass is 3.5.
- **Tour rubric** (10 waypoints, 3840 px, colour mode, approved by the chief architect, no duplicate poses, 7 of 10 inside the slice box): W01 2.33, W02 1.75, W03 1.83, W04 2.33, W05 2.25, W06 2.33, W07 2.33, W08 2.33, W09 1.83, W10 2.08. **Mean 2.14** (round 05: 1.93).
- **Per criterion over all 15 images:** geometry 2.17, materials 1.77, lighting 2.10, **people 1.40**, props 2.07, period 2.87. People is lowest again, at 1 to 2 in all 15 images.
- **Fool rate: 0 % (0 of 5).** Confidences were 0.85 to 0.97 (round 05: all 0.99 on page-scan pairs).
- **Photo-count gate: 5 of 20.** The scorer computes R = 26.5 and F = 0, so the score is 13.3.
- **Not scored (23 photos without a matched camera, D012/D013):** R002, R109, R028, R029, R030, R031, R110 to R118, R038, R039, R040, R041, R070, R080, R119, R120. I invented no scores for them.
- **Comparability:** the rubric scale is one critic's judgement per round. Round 05 was scored by another critic instance. Treat moves of about 0.1 to 0.2 as within judgement noise. R006 (+0.25) and W01 to W08 (+0.1 to +0.5) gained for visible reasons: roof glazing instead of a black plane, the background layer populated, racks filled, spider-form flywheels.
- **Camera finding (historian):** the R108 camera (`world/cameras/R108.json`) lies 0.3 m and 3 deg from R001's. The two renders are near duplicates, yet the R108 photograph is a clearly closer view with men filling the left half. One of the two camera estimates is probably wrong. As it stands, R108 adds a second sample of the same view rather than a second test.

**Ranked visual gaps per builder role (image and region):**

Crowd builder:
1. **Faces.**
   - Black "bandit-mask" eye bands: W03 left and centre-left men, W08 centre man in the cap, W06 first man at the line, R004 centre.
   - Faceted low-poly heads and caps: W05 left foreground cap, W09 foreground heads.
   - In photo1914, faces read as smooth dolls: R001 and R108, the near men.
2. **Hands and poses.**
   - Claw or bird-foot hands: W09 foreground bench men, W10 left foreground man.
   - The W04 left foreground pose (hand at the face, elbow up) is still there from round 05.
   - Merged heads: W03 left pair.
   - Arms through backs: W02 left group.
   - A hand dangles idle over the rail: W05 centre man.
   - Braces hang vertically in the air below the hands: W05 upper right, W09 lower right.
   - Splayed, knock-kneed stances: W10 background bench men.
3. **Clothing.**
   - Black-and-white polygon shards on shirt backs: W10 centre-right men, W07 upper-left background men, W09 centre.
   - Aprons are flat torn-paper shapes: W02 right, W05 centre.
   - Feet read bare or in socks: W02 bottom row, W03 bottom.
   - In photo1914, every near man is a white shirt plus black waistcoat (R001, R108). R108's men wear dark jackets, hats and moustaches, and R001 has a knitted cap and a striped shirt; none of these exists.

Lighting and materials:
1. **Far-field window band** blown to paper white in every photo1914 render: R001 upper right, R108 right third, R003 centre band, R004 centre band. The photographs fall off into dark clutter.
2. **Tonal structure of photo1914.** R001 and R108 are dark in the middle ground with no flash-lit foreground. R003 and R004 are back-lit, where the photos are flash-lit from the camera.
3. **Floor.** A cloud-like dirt mask (W04 and W06 floor, W08 left) and a wood-block or tile floor in W09 left and W10.
4. **Tarpaulins** carry a green camouflage texture: W09 top right, W06 and W08 top right, W10 the band under the girder.
5. **Glazing** is clean and regular with a checker of tinted panes: R006 upper half, W10 top.

Environment builder:
1. **R006.** The upper third is one flat dark soffit. The inclined elevator and chutes do not read; one diagonal beam at the left is all there is. Placement is unresolved (conflict C1); the background layer puts the group relative to the camera.
2. **R003 composition.** The left half is empty plank floor running to a window band, where the photo is a tight crowd with hung sheets behind. Check the R003 camera (position and yaw) before adding clutter.
3. **W03.** A column fills the centre of the frame. The waypoint is approved, but the column is the main subject; a 1 to 2 ft lateral move would show the line.

Machinery and props:
1. **Trough contents** are a sparse scatter on bare bottoms: R001 lower centre, R108 lower centre, W01 lower left, W05 lower right. The photos show heaped washers and studs.
2. **Square dark boxes** stand in the open aisle: R001, R108 and W01 right half. They appear in no photograph; remove them or justify them with a source.
3. **R006 elevator, chutes, pedal and pipe railing** (shared with the environment builder).
4. **Low-poly octagonal pulleys and blocky drive** (W10 centre left, W08 lower right). Flywheel stacks on the racks read as octagonal plates (W08 right).

Frontend: see N6.

### N5. Check 5 per capability

- All 13 pass, and the scorer's recomputation agrees with the script.
- **Ledger flag cleared.** C4d (buffer size: a tray capacity) now moves `kpi-bottleneck.total`, `kpi-waitPartMin` and `kpi-station-magneto.B.s01`. C4e (parts delivery: a reorder delay) moves `kpi-waitPartMin` and `kpi-station-...s01`.
- **But no throughput, WIP, lead-time or interval row moved** in either within 2 simulated minutes. The C4e set-up first drains a tray to 3 sets at 66.7 min so that the delay matters.
- **C4b** (operation time) still moves one station row plus parts rows only.
- **C4a and C4c** now move throughput, labour, interval, lead time and units.
- **"Excellent" is now reachable in principle:** the ledger flag no longer withholds it. It is withheld only by long frames: 16 of 3022 over 100 ms, the largest 320 ms in the last 600 frames per load. Console and page errors are 0.

### N6. Check 6: raw numbers per budget, hitches, trust, phone

| Budget | Measured | Met | Note |
|---|---|---|---|
| Desktop median >= 60 fps | 58.14 fps (median 17.2 ms) | NO | Round 05: 59.88. Of 1148 frames, 306 (27 %) take 18 to 25 ms. This is a sustained frame cost, not hitches |
| Desktop 1 % low >= 45 fps | 42.98 fps (p99 45.66) | NO | Round 05: 30.47. The periodic 28 to 39 ms hitch is gone: 1 frame over 25 ms (33.1 ms at frame 953) |
| First interactive view <= 8 s at 50 Mbit/s | 0.58 s (2.47 MB before the view) | yes | Physically consistent |
| Download streamed progressively | 39.6 MB after the first view | yes | Bundle 46.3 MB (+61 % on round 05) |
| Phone loads | not measured | NO | No device |
| Phone >= 30 fps | not measured | NO | No device |

- **Other runs.** Medium is now really cheaper and smooth: webgpu medium 59.88 / 51.65, webgl2 medium 59.88 / 50.40, low 59.88 / 51.50. In round 05, medium was 7.95 and webgl2 4.40, so the medium/WebGL2 hitches of 300 to 800 ms are fixed. High at 1000x: 58.48 / 40.49.
- **Cost on the high tier rose:**

  | High tier | Round 05 | Round 06 |
  |---|---|---|
  | Triangles (camera pass) | 600k | 716k |
  | Draw calls | 233 | 280 |

  This is the likeliest cause of the 18 to 25 ms frames at 1440p. Medium at 0.8x resolution with 642k triangles holds 60.
- **Trust.** The run is idle by the rule: peak 3.54, mean 2.90 competing cores over 36 samples. The competitors were system services for the whole run: corespotlightd about 1.0 core, IntelligencePlatformComputeService about 0.9, XProtect remediators up to 0.9, mediaanalysisd early on. Round 05's run had a mean of 0.73. IntelligencePlatformComputeService and mediaanalysisd may use the GPU or Neural Engine, which `ps` cannot see (scorer.md, "Limits of the rule"). The threshold experiment showed uniform 2 to 3 fps shifts under heavy load. **Part of the high-tier shift may therefore be the machine, not the build.** I could not separate the two. A standalone `npm run check:perf` on a machine without indexing would settle it; I did not run it, because the brief allows a re-run only for an untrustworthy result.
- **Phone gap.** Both phone budgets are hard-coded "not measured" in `check6_perf.ts` (lines 195-196). There is no path for the owner's `?perf=1` result code to enter the scorer (`docs/qa/phone_run.md` describes the run, not the ingestion). **Check 6 cannot pass even after a phone run** until the scorer accepts a recorded device result. The informative proxy (low tier, 390x844 @2x, CPU 4x throttled, this Mac's GPU) gives median 56.5 and 1 % low 17.5. It is not a phone measurement.

### N7. Sourcing and leakage

- **Check 7:** 615 of 615 items; leakage PASS (0 hits in 253 files, allowlist now empty); it gates check 7 as D016 says (`check7_sourcing.ts` l.180-187).
- **My own grep** of the 12 target values over `sim/`, `ui/src/`, `world/` and `assets/` (`.json`, `.ts`, `.tsx`, `.gltf`) found 0 hits. A grep for chassis headline phrases (93 min, 1,212, 12.5 h, 12 h 28) found 0 hits.
- **Scenario files** contain no literal numbers: every value is a parameter reference.
- **Calibration** values and bounds are unchanged (CAL-04).
- **Estimate shares:** all tables 50.2 %; used by scenarios 72.2 % (round 05: 71.0 %). Six `derived` entries are used, among them the new `zone_pitch`.
- **Guardrail 2 finding (world layout, information line).** `world/layout/background_se.json` (D014 layer, 93 placements and 64 men) carries `photo`, `confidence` and group-level `why` reasoning, but no `source`/`src`/`*_src` attribution the scorer can read. Its 690 numbers count as **unattributed**, and the layout "estimate share" fell from 55.1 % to 36.7 % only because the denominator grew. The reasoning exists in the group `why` texts. This is a format gap, not missing reasoning, but the headline share now reads better than the truth. Fix in the generator: mark the placements `estimate` with the group as `src`.
- **No tuned input found.** The only State B input change is D018 (N2). Stocks are estimates and non-binding in the base case (A and B_early identical to round 05), but close to binding (N3).

### N8. D016 to D018: do they do what they claim?

| Item | Claim | Verified |
|---|---|---|
| D016.1 | A failing leakage scan fails check 7 | Yes, in code (`check7_sourcing.ts` l.180-194); scan clean this round |
| D016.2 | Blind pairs use the plate crop | Yes. R003, R004, R006 and R108 have `photoCrop`; R001 is the whole NARA print (no text). Both sides were downscaled at least 2x by the same function; no page text was visible in any pair |
| D016.3 | Tour approved, distinct poses, W03/W09 at 8 ft | Yes (`approvedBy` present, no same-pose pair, Z 8 ft). Approval is a free-text string; see N9 |
| D016.4 | Stocks do not change base KPIs | Yes. A and B_early are identical to the unit with round 05 |
| D016.5 | Causal arm must beat noise; B scores 93 | Yes. 93.3 this round (gain 5.50 < 6.40) |
| D016.6 | Background layer, all `simulated: false` | Yes. 93 of 93 placements and every man carry `simulated: false`; men are `illustrative: true` |
| D017.2 | Photo-mode print stage | Not verified. I did not measure paper white or black in the renders |
| D018 | Even pitch, no KPI motive | Yes on inputs, derivation and timing; KPI effect nil (N2) |

### N9. What in scorer v0.4 / sim v0.5 could let a builder pass without earning it (or block wrongly)

1. **(Blocks wrongly, high) No phone ingestion in check 6** (N6). The check can never pass, whatever the owner measures.
2. **(Medium) The causal arm cannot fail check 3 alone.** It is 1 of 15 predictions on a line, so a permanently failing arm leaves the subtest at 93.3 and the check passing. Since round 05 it has said "the named bottleneck does not limit State B" every round. Make the arm its own subtest, or require it on every non-capped line.
3. **(Medium) Tour approval is self-declared text** matched by `/chief architect|qa critic|critic/i` (`check4_visual.ts` l.63). Any agent can write it, and it is not tied to the waypoint content. Record a hash of the waypoint list in the approval, and refuse if `tour.json` changed after it.
4. **(Medium) The tiers of check 4 and check 6 are not tied.** Check 4 does not verify that the scored renders used the tier and renderer check 6 measures. They agree this round (webgpu, high). A builder could otherwise render the stills at a richer setting than the one measured, or thin "high" for check 6.
5. **(Medium) The ledger flag counts any non-`kpi-parts-*` row as a flow KPI.** C4d/C4e pass "with flow" on `kpi-waitPartMin` and a station row while throughput, WIP and lead time do not move. The checklist intent ("the bottleneck moves", KPIs respond) needs a flow row: throughput, interval, WIP, lead time or bottleneck.
6. **(Low) Layout estimate share improves when unattributed numbers are added** (N7). Report the sourced share, or fail the line above a small unattributed count.
7. **(Low) The trust rule cannot see GPU or Neural Engine competitors** (N6); this run had about 1 core of an AI compute service.
8. **(Low, stricter not looser) The noise rule uses the per-seed SD** instead of the SE of the paired difference.
9. **(Low) Stock estimates near binding** (N3): a future lever for tuning. Guard them like operation times.
10. **(Process) The rubric rests on one critic instance per round.** There is no inter-rater check, so expect scale drift between rounds.

### N10. Blind test against the key (opened only after the run)

| Pair | Photo | My pick | Real | Confidence | Fooled |
|---|---|---|---|---|---|
| P01 | R006 | left | left | 0.90 | no |
| P02 | R003 | left | left | 0.92 | no |
| P03 | R001 | right | right | 0.97 | no |
| P04 | R004 | right | right | 0.85 | no |
| P05 | R108 | right | right | 0.93 | no |

- **5 of 5 correct; fool rate 0 %.**
- The test was blind as the schema asks. I cannot exclude prior knowledge of the R001 NARA image from training.
- The plate crops removed the page-text giveaway, so this is the first fair pair set. What gave the renders away:
  - In every pair: clean, even glazing and lamp rows, and empty floor.
  - P03 and P05: identical doll-faced men.
- The pairs are small (163 to 800 px wide) because the S001 plates are only about 700 px. At that size people, clutter and tonality decide the pick, not texture.

### N11. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 Historical fit | **PASS (fragile)** | 77.0 / 55.3. Neutral pace 54.2 / 0 would fail. CAL-04 on all bounds. Informative A+B KPIs average 65.5 |
| 2 Holdout | n/a for slice 1 | judge only (slice-2 gate) |
| 3 Causal plausibility | **PASS** | 99.7. magneto_B causal arm below noise (93.3) |
| 4 Lifelike visuals | **FAIL** | 13.3. Photo 1.90 and tour 2.14 against 3.5, fool rate 0 % against 10 %, 5 of 20 photos |
| 5 Interaction | **PASS** | 13 of 13; not excellent (16 frames over 100 ms) |
| 6 Performance | **FAIL** | High tier 58.14 / 42.98 against 60 / 45 (trusted run, with the GPU caveat); phone not measured and not ingestible |
| 7 Sourcing | **PASS** | 615 of 615, leakage clean and gating; estimate share 72.2 % (not excellent) |

**Slice 1 does not pass its gate** (checks 4 and 6).

### N12. Highest-value fixes per role (ranked)

**Crowd builder**
1. Faces: remove the black eye bands; fix faceted heads and caps (W03, W08, W06, W05, W09).
2. Hands holding tools, no claw hands, no idle dangling hands; braces in the hand (W05, W09, W10, W04 left).
3. Draped garments without polygon shards; real aprons; shoes; variety (dark jackets, knitted cap, striped shirt, moustaches) in photo1914 (R108, R001).

**Lighting and materials**
1. Far-field window band and photo1914 tonality: a flash-lit foreground and dark, cluttered depth (R001, R108, R003, R004).
2. Floor dirt mask and one floor type per room (W09, W10). Tarpaulin texture.
3. Glazing variety: dirt and broken regularity (R006, W10).

**Environment builder**
1. R006: soffit plane and elevator legibility.
2. R003 left half empty (check the camera first, with the historian).
3. W03: lateral move off the column (needs the chief architect's re-approval).

**Machinery and props**
1. Heaped trough contents (R001, R108, W01, W05).
2. Remove the unsourced floor boxes in the aisle (R001, R108, W01).
3. Pulley and drive faceting (W10, W08); flywheel stacks on racks (W08).

**Frontend / performance**
1. High-tier frame cost at 1440p: triangles 716k and 280 draw calls give 27 % of frames over 18 ms. Merge, LOD the crowd and background men, or cap resolution on high.
2. Long frames in the check-5 script (16 over 100 ms, max 320 ms): the last blocker for check 5 "excellent".
3. Bundle 46.3 MB: trim before the phone run.

**Sim engineer / scorer owner**
1. Phone result ingestion for check 6 (a recorded, signed code from `?perf=1` with device string and commit).
2. Causal arm as its own gate; tour approval hashed to its waypoints; check 4/6 tier tie; flow-row rule for C4d/C4e.
3. State B: the detector names s10, but relief does not raise output beyond noise. Investigate how the bottleneck is defined on a line limited by line stops (for example, by stop-causing station).

**Historian**
1. Camera files for 15 more photographs (photo-count gate), with plate crops.
2. Re-check the R108 camera (duplicates R001's while the photo is closer) and the R003 camera.
3. Attribution fields for `background_se.json`; evidence for the stock inputs before they come close to binding.

**Chief architect**
1. Rule on phone ingestion and on the causal arm as a separate subtest.
2. Decide whether the per-slice photo count stays at 20; the gate cannot be met without it.

### N13. Five highest-value next actions overall

1. **People** (crowd builder): people score 1 to 2 in all 15 images and give the renders away in every blind pair. Faces, hands with tools, and draped varied clothing are the largest lever on both the rubric and the fool rate.
2. **The photo-count gate and camera correctness** (historian plus chief architect): 15 more matched cameras, and a check of the R108 and R003 cameras. Without them check 4 cannot pass whatever the renders look like.
3. **Check 6 made passable:** scorer ingestion of a real phone result, then the owner's phone run; and the high-tier frame cost (716k triangles, 280 draw calls) re-measured on a machine without indexing services.
4. **Photo1914 tonality and depth** (lighting): no blown window band, a flash-lit foreground, a dark and cluttered far field. This is the second giveaway in every pair.
5. **State B model honesty:** check 1 passes only on the fitted pace and the chain-capped B_early. State B misses by 41 to 71 % at neutral pace, and its named bottleneck does not limit the line. This is the main risk for the holdout (check 2); the July 1914 photographs remain the deciding evidence.

### N14. What I did not finish or could not verify

- I did not run the sim with D018 reverted. The attribution of the State B delta to D018 rests on A and B_early being identical to round 05.
- I did not separate machine load from build cost in the high-tier check-6 result (N6).
- I did not verify the D017 print stage (paper white and black) on the renders.
- I did not measure dimensions (flywheel, worker height, girder height) in the renders. Rubric scores are visual judgements by one critic.
- I did not check each of the 54 `anim_map.json` estimates, or the `background_se.json` group reasoning, entry by entry.
- Per-seed paired differences for the causal arm are not in the scores file, so I could not test the 5.50 gain statistically.
