# QA round 05: scorer output

- Commit: `ae6d65f8ce2577a99398c0d94f8526dc3815e64a` (working tree had uncommitted changes)
- Date: 2026-12-09T15:36:25.989Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score -- --round` (scorer v0.2). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged". `worker.both.variability.spread` = 0.5 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged". `worker.both.allowance.share` = 0 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0"; D010 marks CAL-04 "not converged".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 77.0 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 100.0 | PASS |  |
| 4 | Lifelike visuals | 0.0 | FAIL | docs/qa/round-05.visual.json refused: 10 problem(s) (renders must prove matched-camera poses; see failures) |
| 5 | Interaction | 100.0 | PASS | 13 of 13 capabilities pass; not excellent |
| 6 | Performance | 33.3 | FAIL | 2 of 6 budgets met; desktop NOT met; phone not measured (pass needs desktop met and phone loads) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **68.4** | | |
| | Leakage scan (part of check 7) | 0 hit(s) | FAIL | 0 allowlisted hit(s); 1 STALE allowlist entry |

## Check 1: historical fit

Average 77.0, minimum 55.1. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.

| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |
|---|---|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 1484.00..1490.00 | 2.38 | 25.2 % | 62.1 |  |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 min | 10.53 | 10.51..10.55 | 0.02 | 20.0 % | 74.9 |  |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 s | 21.79 | 21.74..21.83 | 0.03 | 20.1 % | 74.7 |  |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 units per 8-h shift | 1044.20 | 1037.00..1053.00 | 4.78 | 21.8 % | 70.5 |  |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 min | 6.44 | 6.38..6.48 | 0.03 | 27.9 % | 55.1 |  |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 s | 27.58 | 27.35..27.77 | 0.13 | 27.9 % | 55.3 |  |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 units per 8-h shift | 1172.10 | 1170.00..1173.00 | 1.10 | 0.2 % | 100.0 |  |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 min | 7.37 | 7.37..7.38 | 0.01 | 0.3 % | 100.0 |  |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 s | 24.57 | 24.55..24.62 | 0.02 | 0.3 % | 100.0 |  |

**magneto_A** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.66 min, p90 17.18 min, WIP 45.87, workers assigned 29, bottleneck magneto.A.st20.

**magneto_B** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 18.42 min, p90 19.00 min, WIP 40.09, workers assigned 14, bottleneck magneto.B.s10.

**magneto_B_early** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.38 min, p90 16.39 min, WIP 40.00, workers assigned 18, bottleneck magneto.B_early.s07.

Where the paid time goes in the measured shift (share of assigned worker-time over all stations, mean over seeds; reported, not scored):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1044.2 | 79.2 % | 0.0 % | 20.8 % | 0.0 % | 0.0 % | 627.5 | 11.0 % | 2159.2 | magneto.B.s10 |
| magneto_B_early | 1172.1 | 70.6 % | 0.0 % | 29.4 % | 0.0 % | 0.0 % | 12.1 | 0.1 % | 268.9 | magneto.B_early.s07 |

### Information, not scored: check 1 at neutral pace

The same protocol and formula with the worker pace factor at 1.00 (operation times as the tables state them; fitted value 0.75), spread and allowance as fitted. Average 54.2, minimum 0.0: would FAIL the check-1 rule. Shows how much of check 1 the fitted pace carries.

| Target | Scenario | KPI | Target value | Sim mean at pace 1.0 | Deviation | Score |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 | 1115.50 | 6.1 % | 100.0 |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 | 14.04 | 6.6 % | 100.0 |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 | 29.05 | 6.5 % | 100.0 |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 | 782.90 | 41.4 % | 21.6 |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 | 8.58 | 70.6 % | 0.0 |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 | 36.79 | 70.5 % | 0.0 |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 | 903.00 | 23.1 % | 67.1 |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 | 9.57 | 30.2 % | 49.5 |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 | 31.90 | 30.1 % | 49.7 |

## Check 2: holdout prediction

judge only: chassis targets live outside the builders' reach (D003); not run by builders

## Check 3: causal plausibility

| Scenario | bottleneck | little | conservation | monotonicity_worker | monotonicity_supply | determinism_node | determinism_browser |
|---|---|---|---|---|---|---|---|
| magneto_A | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| magneto_B | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| magneto_B_early | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| **mean** | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |

Pass rule: every subtest >= 90 in every scenario. Little's law is tested over a window of 10 measured shifts after the warm-up (edge bias about lead time / window). Browser parity: the same scenario, seed and commands run headless in Node and in a real browser Web Worker (Vite bundle of sim/worker, Playwright); state hashes at every checkpoint, the final KPI report, the event stream (count and digest) and a snapshot/restore replay must all be identical, else 0.

Browser used for parity: playwright channel chrome 158.0.8127.108 (Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36).

WebKit parity also run (a scenario scores 100 only if both engines match Node): playwright webkit (cached build webkit-2359; playwright-core expects webkit-2388) 27.2 (Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15).

| Scenario | Seed | Checkpoints equal | KPI report equal | Events (Node / browser) | Snapshot replay equal |
|---|---|---|---|---|---|
| magneto_A | 1 | 8 of 8 | yes | 970852 / 970852 (same digest) | yes |
| magneto_B | 1 | 8 of 8 | yes | 139317 / 139317 (same digest) | yes |
| magneto_B_early | 1 | 8 of 8 | yes | 174624 / 174624 (same digest) | yes |

Causal arm of the bottleneck subtest (QA round 04 C7): relieve the bottleneck the detector names (seed 1) and compare mean units per shift over all seeds (common random numbers). It counts as one more prediction on lines that are not transport-capped; a paced line whose mean output reaches 99 % of the chain's slot rate (shift x speed / pitch) is transport-capped and reported here only.

| Scenario | Named bottleneck | Relief | Chain cap (units/shift) | Capped | Units/shift before | After relief | Raised | Counted |
|---|---|---|---|---|---|---|---|---|
| magneto_A | magneto.A.st20 (station) | operations of magneto.A.st20 at 1/1.5 of their time | no chain | no | 1487.10 | 1514.50 | yes | yes |
| magneto_B | magneto.B.s10 (station) | operations of magneto.B.s10 at 1/1.5 of their time | 1173.3 (magneto.B.line) | no | 1044.20 | 1050.60 | yes | yes |
| magneto_B_early | magneto.B_early.s07 (station) | operations of magneto.B_early.s07 at 1/1.5 of their time | 1173.3 (magneto.B.line) | yes | 1172.10 | 1173.30 | yes | no (reported separately) |

## Check 4: Lifelike visuals

docs/qa/round-05.visual.json refused: 10 problem(s) (renders must prove matched-camera poses; see failures)

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.77 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 1.93 |
| fool rate >= 10 % | NO | 0.0 % (0 of 5) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 05; had not opened any round-05 render, reference photo or the key before picking; picks recorded in docs/qa/round-05.picks.md before any other file was opened. General knowledge of the famous R001 NARA image from training cannot be excluded. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 5 scored; 5 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-05/R001_A_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R108 | renders/round-05/R108_A_t1800_photo1914.png | 2.5 | 1.5 | 2 | 1.5 | 2 | 3 | 2.08 |
| R003 | renders/round-05/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1 | 3 | 1.67 |
| R004 | renders/round-05/R004_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1 | 1 | 3 | 1.75 |
| R006 | renders/round-05/R006_B_t1800_photo1914.png | 1 | 1 | 1.5 | 1 | 1 | 2.5 | 1.33 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-05/tour/W01_A_t1800_colour.png | 3840 | 2.25 |
| W02 | renders/round-05/tour/W02_A_t1800_colour.png | 3840 | 1.83 |
| W03 | renders/round-05/tour/W03_A_t1800_colour.png | 3840 | 2.17 |
| W04 | renders/round-05/tour/W04_A_t1800_colour.png | 3840 | 1.83 |
| W05 | renders/round-05/tour/W05_A_t1800_colour.png | 3840 | 2.00 |
| W06 | renders/round-05/tour/W06_B_t1800_colour.png | 3840 | 2.17 |
| W07 | renders/round-05/tour/W07_B_t1800_colour.png | 3840 | 1.92 |
| W08 | renders/round-05/tour/W08_B_t1800_colour.png | 3840 | 2.08 |
| W09 | renders/round-05/tour/W09_B_t1800_colour.png | 3840 | 1.08 |
| W10 | renders/round-05/tour/W10_B_t1800_colour.png | 3840 | 2.00 |

Blind test: viewer QA critic (Opus 5.5), round 05; had not opened any round-05 render, reference photo or the key before picking; picks recorded in docs/qa/round-05.picks.md before any other file was opened. General knowledge of the famous R001 NARA image from training cannot be excluded., blind; fooled 0 of 5.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R001 | right | 0.99 | right | no |
| P02 | R003 | left | 0.99 | left | no |
| P03 | R006 | left | 0.99 | left | no |
| P04 | R004 | right | 0.99 | right | no |
| P05 | R108 | left | 0.99 | left | no |

File refused:

- W01: sidecar records no pose
- W02: sidecar records no pose
- W03: sidecar records no pose
- W04: sidecar records no pose
- W05: sidecar records no pose
- W06: sidecar records no pose
- W07: sidecar records no pose
- W08: sidecar records no pose
- W09: sidecar records no pose
- W10: sidecar records no pose

## Check 5: Interaction

13 of 13 capabilities pass; not excellent

Run `9f684308-31fb-48f7-945f-64e1fb2956f9` in this invocation (commit ae6d65f8ce, 51 s; playwright-core channel chrome, headless, Chrome 158.0.8127.108, renderer webgpu). Score = share of the 13 required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.

| Capability | Pass | Evidence |
|---|---|---|
| C1a Watch production (units and men drawn from the sim, moving) | PASS | units drawn = units in process (sim ledger): drawn 19, sim in process 19; workers drawn: 14 workers drawn; a unit moved along the line in 1 simulated minute: unit 0 moved 1.118 m; chain dogs drawn from the sim odometer: 80 dogs; units drawn at their build stage (stage table, op.end events): 7 stages for 21 of 21 units; sprockets turn with the simulated chain: angles 2.57,2.57,2.57,2.57,2.31,2.31 -> 1.39,1.39,1.39,1.39,0.84,0.84; flywheel stock drawn on the skids = sim buffer level: 39 drawn, buffer level 39 |
| C1b Walk in first person (keys, eye height, collision) | PASS | mode is walk: walk; W moves the walker: moved 1.79 m in 2.5 s; eye height 1.65 m: y = 1.65; collision: the walker stops at the line: distance from line axis 0.71 m (half gauge 0.16 m); A strafes: strafe distance > 0.3 m |
| C1c Fly over the plant (free camera, Q/E height, no collision) | PASS | mode is fly: fly; E raises the camera: y 1.65 -> 10.649; drag turns the view: yaw 0 -> -0.25; F toggles to walk: walk |
| C2 Switch State A / B (sim reloads; KPIs come from the new state) | PASS | state is A, scenario magneto_A: A magneto_A; time restarts at 0: t = 0; State A KPIs computed by the sim (29 men echoed, units completed): workers 29, units 148; panel shows the State A report: 38 panel figures equal the sim's KpiReport; world rebuilt for the hand-pushed line (no chain dogs): dogs 0, workers 29; switch back to B: magneto_B |
| C3 Click a station and a worker: operation, time, kind, citation, live stats | PASS | real click selects that station or one of its men: {"kind":"worker","id":"w5"}; operation shown: Station 5 of 14: Align magnets and check polarity; Run down magnet bolts 1-4; Ru; operation time with kind: estimate: operation time33.4 sestimateS133 MTM-1 (Methods-Time Measure; every citation resolves in docs/sources.md: 7 citations; unresolved: none; estimated and fitted values marked: estimate,estimate,estimate,estimate,fitted,fitted,fitted; live stats from the sim: utilisation 95.4 % / 70.9 %; operations completed 24 / 28; real click on a man selects a worker: w2; worker inspector: station, s |
| C4a What-if: staffing per station (KPI panel reflects it within 2 simulated minutes) | PASS | sim accepted the command: 1 command recorded; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total …; panel equals the sim's KpiReport: 23 panel figures equal the sim's KpiReport |
| C4b What-if: operation time factor | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-station-magneto.B.s03; panel equals the sim's KpiReport: 23 panel figures equal the sim's KpiReport |
| C4c What-if: line speed | PASS | sim accepted the command: ok; KPI panel differs after 2 min: changed: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-lead-p90.total; panel equals the sim's KpiReport: 23 panel figures equal the sim's KpiReport |
| C4d What-if: buffer size | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 7176e44364097569 vs ca47deee950f241c; KPI panel differs from the no-change run after 2 min: changed: kpi-parts-stock-magneto.B.buf.flywheel.window, kpi-parts-stock-magneto.B.buf.flywheel.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total; panel equals the sim's KpiReport: 23 panel figures equal the sim's KpiReport |
| C4e What-if: parts delivery | PASS | sim accepted the command: ok; simulation state diverges from the no-change run: 7176e44364097569 vs e1a9b04e3a6a0fbc; KPI panel differs from the no-change run after 2 min: changed: kpi-parts-stock-magneto.B.buf.flywheel.window, kpi-parts-stock-magneto.B.buf.flywheel.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total; panel equals the sim's KpiReport: 23 panel figures equal the sim's KpiReport |
| C4f What-if: add and remove a conveyor segment (world redrawn from the new layout) | PASS | addSegment accepted by the sim: 1 command recorded; layout geometry version advanced and the world rebuilt from it: geometryVersion 0 -> 1; transport drawn 3 ft longer: length 18.2880 -> 19.2024 m (expected +0.9144); added stretch drawn at its place: [{"segment":"magneto.B.line.seg1","transport":"magneto.B.line","startM":7.3152,"endM":8.2296,"status":"open"}]; new work position drawn: new: magneto.B.new1; stations 14 -> 15; its man drawn: workers drawn 14 -> 15; KPI panel differs from the no-change run after 2 min: changed: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.t |
| C5 Time controls: pause, 1x to 1000x, scrub, reset | PASS | paused: time holds: t = 2400000; 1x runs at about real time: 0.990 sim ms per wall ms; 1000x runs at about 1000x: 980 sim ms per wall ms; scrub moves time back: t = 2915000; scrub forward to the end restores the identical end state: 50162eed63bd12bb / 50162eed63bd12bb; scrubbing back twice gives the identical state: 9fa4bbfc60ee5d26 / 9fa4bbfc60ee5d26; key 5 sets 1000x: speed preset; reset returns to t = 0: t = 0; reset state equals a fresh load: 1fff7e5c36a69cae / 1fff7e5c36a69cae |
| C6 KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap | PASS | figures update as time runs: 34 figures changed; panel equals the sim's KpiReport: 23 panel figures equal the sim's KpiReport; each KPI has a D001 definition tooltip: 12 rows with tooltips; utilisation per station: 14 station bars; bottleneck marked: 1 station bar(s) marked, kind station; 3D heatmap overlay on: utilisation; H cycles the heatmap: utilisation -> blocked |

KPI panel rows that changed against the no-change run after 2 simulated minutes (what-if capabilities; C4d and C4e pass on these rows, QA round 04 C5):

- C4a: kpi-labour.window, kpi-labour.total, kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-lead-p90.total, kpi-workers.window, kpi-workers.total, kpi-bottleneck.window, kpi-bottleneck.total, kpi-parts-stock-magneto.B.buf.flywheel.window, kpi-parts-stock-magneto.B.buf.flywheel.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total, kpi-station-magneto.B.s01, kpi-station-magneto.B.s02, kpi-station-magneto.B.s03, kpi-station-magneto.B.s04, kpi-station-magneto.B.s06, kpi-station-magneto.B.s07, kpi-station-magneto.B.s08, kpi-station-magneto.B.s10, kpi-station-magneto.B.s12, kpi-station-magneto.B.s13
- C4b: kpi-station-magneto.B.s03
- C4c: kpi-wip.window, kpi-wip.total, kpi-lead-mean.window, kpi-lead-mean.total, kpi-lead-p90.window, kpi-lead-p90.total, kpi-station-magneto.B.s12, kpi-station-magneto.B.s13
- C4d: kpi-parts-stock-magneto.B.buf.flywheel.window, kpi-parts-stock-magneto.B.buf.flywheel.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total
- C4e: kpi-parts-stock-magneto.B.buf.flywheel.window, kpi-parts-stock-magneto.B.buf.flywheel.total, kpi-parts-arrived-magneto.B.buf.flywheel.window, kpi-parts-arrived-magneto.B.buf.flywheel.total
- C4f: kpi-labour.window, kpi-labour.total, kpi-workers.window, kpi-workers.total, kpi-station-magneto.B.s08, kpi-station-magneto.B.s09, kpi-station-magneto.B.new1

Excellent: no. Console errors 0, page errors 0, frames over 100 ms 13 of 2731, max frame 307.60 ms (last 600 frames per page load). Measurement note from the script: frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load.

## Check 6: Performance

2 of 6 budgets met; desktop NOT met; phone not measured (pass needs desktop met and phone loads)

Measured in this invocation (run `ba260fde-9188-496b-9aab-1f1cc42889f5`, idle: peak competing load 1.66 cores, mean 0.73 (threshold 4 cores in any 5 s interval, 28 samples)). playwright-core channel chrome, headless, Chrome 158.0.8127.108; machine Apple M2 (8 cores); viewport 2560x1440 @1x; bundle 28789097 bytes.

Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.

| Budget | Met | Measured | Detail |
|---|---|---|---|
| desktop median >= 60 fps (1440p) | NO | 59.88 fps | 1179 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; NOT counted as 60: the cap is not shown (median 16.70 ms, 1.19 % of frames faster than 0.9 x period) |
| desktop 1 % low >= 45 fps | NO | 30.47 fps | mean of the slowest 1 % of 1179 frames; 99th-percentile figure 35.97 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x |
| first interactive view <= 8 s at 50 Mbit/s | yes | 0.54 s | max(ready 236, first frame 243, world built 536) ms; 2168251 bytes before the view, minimum wire time 347 ms |
| total download streamed progressively | yes | 22929239 bytes after the first view | 2168251 bytes before the first view, 25097490 by the end of the progressive load |
| phone (recent iPhone, Safari) loads on a reduced tier | not measured | not measured | no phone device available; an emulated device is not a phone measurement |
| phone runs at >= 30 fps | not measured | not measured | no phone device available; an emulated device is not a phone measurement |

| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |
|---|---|---|---|---|---|---|---|---|
| webgpu high | 60x | 1179 | 59.88 | 30.47 | 35.97 | 38.90 | 233 | 599796 |
| webgpu medium | 60x | 1126 | 59.88 | 7.95 | 38.02 | 816.30 | 236 | 556220 |
| webgpu low | 60x | 1195 | 59.88 | 33.32 | 40.32 | 35.40 | 101 | 235350 |
| webgl2 medium | 60x | 1059 | 59.88 | 4.40 | 24.57 | 793.60 | 236 | 566854 |
| webgpu high | 1000x | 593 | 59.88 | 44.41 | 47.62 | 28.30 | 241 | 607029 |

## Check 7: sourcing

Items passing: 537 of 537 (score 100.0; pass only at 100 %).
- Parameter references in scenarios: 148 of 148 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 388 of 388 name a source id that resolves in docs/sources.md (66 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 372 entries (sourced 138, gap 72, derived 8, estimate 151, fitted 3); estimate share 50.3 % of valued entries, derived 2.7 %.
- Used by scenarios: 131 entries (sourced 32, estimate 93, derived 3, fitted 3); estimate share 71.0 % of valued, derived 2.3 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_bothsides.json: 88 of 88 sources resolve.
- World layout values (information only, not part of the score): 1371 numbers in world/layout/*.json, estimate share 55.1 % (per file in the diagnostics section).

### Leakage scan: FAIL (0 hit(s) in 232 files; 0 allowlisted hits)

Scanned: sim/, ui/, world/, assets/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 38 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, 1 entry.

- STALE allowlist entry 0 (assets/char/char.worker.anim.json, value `1212`): it matches no hit any more; remove it.

Fitted values (D007 d): `worker.both.pace.factor` = 0.75 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.variability.spread` = 0.5 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.allowance.share` = 0 (CAL-04, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d).

## Sensitivity (information only, not scored)

Declared alternatives (scenario field `sensitivity`, tables under sim/params/sensitivity/), run with the check-1 protocol (seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; warm-up shift, one measured shift). Never part of any score; the baseline is what check 1 scores.

### magneto_B: magneto_B.both_sides

Basis: D010 (b): the 1914 line worked from both sides (D009 d) is a declared sensitivity, reported next to the one-sided baseline every round; never the baseline until the S106 photographs are measured under a committed protocol.

Tables replaced: `magneto_B.json` -> `sensitivity/magneto_B_bothsides.json`.

Entries changed: 38 (`magneto.B.op_all.time_s` 407.8 -> 380; `magneto.B.st01.time_s` 29.4 -> 28.4; `magneto.B.st02.time_s` 24.1 -> 23.2; `magneto.B.st03.time_s` 24.1 -> 23.2; `magneto.B.st04.time_s` 24.1 -> 23.2; `magneto.B.st05.time_s` 33.4 -> 29.4; `magneto.B.st06.time_s` 25 -> 23; `magneto.B.st07.time_s` 19.3 -> 17.3; `magneto.B.st08.time_s` 19.3 -> 17.3; `magneto.B.st09.time_s` 36.2 -> 34.2; `magneto.B.st10.time_s` 36.2 -> 34.2; `magneto.B.st11.time_s` 36.3 -> 34.3; `magneto.B.st12.time_s` 30.7 -> 28.7; `magneto.B.st13.time_s` 34.1 -> 32.1; `magneto.B.st14.time_s` 35.6 -> 31.6; `magneto.B.stations.side_14` [1,1,1,1,1,1,1,1,1,1,1,1,1,1] -> [1,1,2,2,1,2,1,2,1,2,1,1,1,2]; `magneto.B.workers.side_of_line` "one_side" -> "both_sides"; `magneto.B_early.station.s01.time_s` 29.4 -> 28.4; `magneto.B_early.station.s02.time_s` 24.1 -> 23.2; `magneto.B_early.station.s03.time_s` 24.1 -> 23.2; ... 18 more).

| KPI | Baseline mean (min..max) | Sensitivity mean (min..max) | Target | Baseline deviation | Sensitivity deviation |
|---|---|---|---|---|---|
| units per shift | 1044.20 (1037.00..1053.00) | 1106.00 (1095.00..1119.00) | 1335 units per 8-h shift | 21.8 % | 17.2 % |
| labour min per unit | 6.44 (6.38..6.48) | 6.08 (6.01..6.14) | 5.03 min | 27.9 % | 20.8 % |
| interval (s) | 27.58 (27.35..27.77) | 26.04 (25.74..26.30) | 21.57 s | 27.9 % | 20.7 % |
| lead time mean (min) | 18.42 (18.25..18.54) | 17.37 (17.16..17.55) | no target | n/a | n/a |
| WIP mean | 40.09 (40.08..40.10) | 40.06 (40.05..40.07) | no target | n/a | n/a |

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
| magneto_B | line_stop | 1030.7 | 6.52 | 12.1 % | 713.6 | 0.0 | 713.6 | 0.0 |
| magneto_B | follow, then line_stop (scenario) | 1044.2 | 6.44 | 11.0 % | 627.5 | 2159.2 | 627.5 | 0.0 |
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
| dressing_se.json | 153 | 130 | 23 | 0 | 85.0 % |
| magneto_A.json | 309 | 178 | 131 | 0 | 57.6 % |
| magneto_B.json | 208 | 160 | 48 | 0 | 76.9 % |
| magneto_B_early.json | 236 | 188 | 48 | 0 | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 | 0 | n/a |
| plant.json | 411 | 46 | 361 | 4 | 11.2 % |
| **all** | 1371 | 756 | 611 | 4 | 55.1 % |

## Failures in plain words

- Check 4: W01: sidecar records no pose
- Check 4: W02: sidecar records no pose
- Check 4: W03: sidecar records no pose
- Check 4: W04: sidecar records no pose
- Check 4: W05: sidecar records no pose
- Check 4: W06: sidecar records no pose
- Check 4: W07: sidecar records no pose
- Check 4: W08: sidecar records no pose
- Check 4: W09: sidecar records no pose
- Check 4: W10: sidecar records no pose
- Check 6: desktop.median (desktop median >= 60 fps (1440p)) not met: 59.88 fps; 1179 frames, tier high, webgpu, 60x; viewport 2560x1440 @1x; NOT counted as 60: the cap is not shown (median 16.70 ms, 1.19 % of frames faster than 0.9 x period)
- Check 6: desktop.low1 (desktop 1 % low >= 45 fps) not met: 30.47 fps; mean of the slowest 1 % of 1179 frames; 99th-percentile figure 35.97 fps; tier high, webgpu, 60x; viewport 2560x1440 @1x
- Check 6: phone.loads (phone (recent iPhone, Safari) loads on a reduced tier) not met: not measured; no phone device available; an emulated device is not a phone measurement
- Check 6: phone.fps (phone runs at >= 30 fps) not met: not measured; no phone device available; an emulated device is not a phone measurement
- Leakage: 0 hit(s) in the scanned directories, 1 stale allowlist entry (see the leakage section).

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5, high effort) on 2026-12-09. I did not edit the generated content above. I built none of the scored work and did not read `eval_private/` or any holdout file. I ran `npm run score -- --round` **once** at `ae6d65f`. It exited 0 after 250 s, and I did not re-run it. The "dirty" flag comes only from untracked files: my `round-05.picks.md` and `round-05.visual.json`, the generated round files, `round-05.blindkey.json` and `renders/round-05/`. `git status --porcelain` shows no modified tracked file. Before the run, load average was 2.15 and the top processes were WindowServer, the terminal and a browser. Check 6 measured a peak competing load of 1.66 cores, so its run is trustworthy.

Order followed: (1) I opened only `renders/round-05/blind/P01..P05.png` and wrote my picks to `docs/qa/round-05.picks.md`. (2) I read the documents. (3) I scored the matched renders and the tour. (4) I wrote `round-05.visual.json` and ran the scorer. (5) I opened the blind key only after the run, through the scorer's own table.

### N1. Rounds 02 to 05 side by side, as measured

| Check | R02 | R03 | R04 | R05 | R04 -> R05 |
|---|---|---|---|---|---|
| 1 Historical fit (average / minimum) | 54.5 / 0.0 FAIL | 82.2 / 62.1 PASS | 77.0 / 55.1 PASS | 77.0 / 55.1 PASS | 0 (identical to the unit) |
| 1 at neutral pace (unscored) | - | (60.6, critic arithmetic) | (54.2, critic arithmetic) | 54.2 / 0.0, would FAIL | first scorer-computed figure |
| 2 Holdout | judge only | judge only | judge only | judge only | - |
| 3 Causal plausibility | 85.7 FAIL | 100 PASS | 100 PASS | 100 PASS (now with causal arm and WebKit) | 0 |
| 4 Visuals | 0 (no file) | 0 (no file) | 0 (no file; preliminary 1.70) | **0, file REFUSED** (scorer defect, N4.4); computed figures: photo 1.77, tour 1.93, fool rate 0 % | would be 10.97 if accepted |
| 5 Interaction | 0 (no ui) | 0 (no ui) | 0 (not wired) | **100 PASS** (13 of 13), not excellent | **+100** |
| 6 Performance | 0 | 0 | 0 (not wired) | **33.3 FAIL** (2 of 6 budgets; trusted run) | **+33.3** |
| 7 Sourcing | 100 | 100 | 100 | 100 | 0 |
| Leakage scan | PASS, 0 hits | PASS, 0 hits | PASS, 0 hits, 5 allowlisted | **FAIL**: 0 hits, 1 STALE allowlist entry | **regression** |
| Estimate share, entries used by scenarios | 70.5 % | 70.5 % | 71.0 % | 71.0 % | 0 |
| Estimate share, all tables | - | - | 47.6 % | 50.3 % | **+2.7 pt (worse)**; mostly `magneto_stocks.json`, not loaded by the sim |
| Estimate share, world layout | - | - | 47.0 % (58 unattributed) | 55.1 % (4 unattributed) | **+8.1 pt (worse)**; `anim_map.json` now 100 % estimate (round 04 C7.1 answered by marking, not sourcing), new `dressing_se.json` 85 % |
| **Overall (builders)** | **40.0** | **47.0** | **46.2** | **68.4** | **+22.2** |

What changed is wiring and measurement, not the simulation: no sim input changed since round 04. The only `sim/` code change is segment-id replay in `sim.ts`, plus a new `magneto_stocks.json` that no scenario loads. The +22.2 comes from checks 5 and 6 now being measured in the scorer.

**Regressions:**
- The leakage scan fails. The cause is a stale allowlist entry: commit `c8464c7` rebuilt the animation atlas, and the row that used to be 1212 is now 1221/1240. There is no real hit; my own grep of the 12 target values over `sim/`, `ui/src/`, `world/` and `assets/` (`.json`, `.ts`, `.tsx`) found none either.
- The estimate shares of all tables and of the world layout both rose.
- Check 4 is 0 because the scorer refused the file. The file holds no format error of mine (N4.4).

### N2. Check 1: unchanged and still fragile

- The scored figure is 77.0 / 55.1 (PASS). At neutral pace (D011) the scorer now computes 54.2 / 0.0 (would fail). State A is within 7 % on all three KPIs at pace 1.0. State B misses by 41 to 71 %.
- CAL-04 still sits on all three bounds (pace 0.75, spread 0.5, allowance 0). The round header says so.
- The six informative KPIs (A and B) still average **65.4**, below 70. The pass rests on the three March 1914 scores of 100, and those only test the 18 in pitch: B_early makes 1172.1 against a chain cap of 1173.3.
- Verdict: PASS by the rule, fragile for the same three reasons as round 04 C2. Nothing has changed that would make it less fragile.

Check 3, one new observation. The causal arm counts magneto_B as "raised" on 1044.2 -> 1050.6 units (+0.6 %), after the named bottleneck s10 was relieved by a third. "Raised" is any positive difference (`check3_causal.ts` line 137). With common random numbers this is probably real, but it is tiny. It says the detector's bottleneck on that line is barely binding: the loss comes from 628 line stops spread over all stations. See N7.4.

### N3. Check 4: figures, scored and not scored

- **Photo rubric** (5 matched cameras): R001 2.00, R108 2.08, R003 1.67, R004 1.75, R006 1.33. **Mean 1.77** (pass 3.5; round 04 preliminary 1.70).
- **Tour rubric** (10 waypoints, 3840 px, colour mode): W01 2.25, W02 1.83, W03 2.17, W04 1.83, W05 2.00, W06 2.17, W07 1.92, W08 2.08, W09 1.08, W10 2.00. **Mean 1.93.**
- **Fool rate: 0 % (0 of 5)**, every pick right at 0.99 confidence (see N8). Pass needs 10 %.
- **Photo count gate:** 5 scored of the 28 photographs in the set; the checklist asks for 20.
- **Not scored (23):** R002, R109, R028, R029, R030, R031, R110, R111, R112, R113, R114, R115, R116, R117, R118, R038, R039, R040, R041, R070, R080, R119, R120. They have no camera file in `world/cameras/`, and their subjects (benches, motor lines, machines, craneway) are not built (D012, D013). I did not invent scores for them.
- **Score if the file had been accepted:** R = 100 x (1.878 - 1) / 4 = 21.9, F = 0, so the score would be **10.97**. It would still FAIL on every gate except "blind".

Per-criterion means over the 15 images: geometry 1.97, materials 1.63, lighting 1.90, people **1.30**, props 1.67, period 2.80. People is the lowest criterion on average (it ties or is beaten only where props or the whole frame score 1, as in R003, R006, W09).

**Ranked visual gaps per builder role (image and region):**

Crowd builder:
1. **Faces and hair.**
   - Hair is jagged cut-out cards: W05 top centre and the left foreground man, W08 all near heads, W07 centre.
   - Eyes are black sockets: W05 top centre man, W04 foreground man.
   - In photo1914, faces read as smooth dolls: R001 front man, R108 front man.
2. **Activity.** Hands hang idle at the sides instead of working the flywheel: R001 and R108 front man, W06 the first four men, R003 most men. The photos show every man bent over the work with a tool in his hand.
3. **Broken poses and interpenetration.**
   - W07 left: two men merged into one body, hands above the head holding a brace in mid-air.
   - W04 foreground: elbows up, clawed hands at the face.
   - W05 centre: forearm through the flywheel.
   - W02: knees crossing into neighbours.
4. **Cloth.**
   - White UV-seam or decal patches on backs: W02 right man (blue shirt), W04 the row of shirts, W07 centre.
   - In photo1914, white shirts blow out to pure white: R001 and R108, the five near men.
5. **Feet and variety.** Men stand in socks with no shoes (W02 bottom, W07 right row). There is no knitted cap, striped shirt or dark jacket; R108's men are all in dark jackets.

Lighting and materials:
1. **Far-field tone.** In every photo1914 render, the far hall is a bright, empty window band: R003 across the full width, R004 centre band, R001 and R108 upper left. The photos go dark and cluttered in depth.
2. **Highlights.** Point highlights on the spider studs read as LEDs (R001 centre, R108 lower centre).
3. **Floor.** Blotchy cloud-like dirt mask on the floor (W01, W06 right half, W10 foreground). W10 switches to a wood-block tile pattern.
4. **Tarpaulins.** Green camouflage-like texture (W04 upper right, W08 top, W10 band under the girder).
5. **Glazing.** Roof glazing is clean, regular and modern-looking (R006, W01 top).

Environment builder:
1. **Emptiness** (D014 background layer). Nothing beyond the line: R001 left (the second line is an empty bench), R003 left half, R004 both sides, all tour views. This is the largest single lever after people.
2. **W09 renders inside the roof structure.** The frame is one girder and white glazing (waypoint Z 15 ft at X 520, Y 176). Either the roof is lower than 15 ft there or the waypoint is wrong. Check the eave height against `plant.json`.
3. **R006 overhead.** The upper third is an opaque black plane where the photo shows glazed roof and lattice. The camera is unsourced (conflict C1).
4. **W10 belt drops.** Belts end on floor-level octagonal pulleys that drive nothing (centre left).
5. **W03.** A massive girder crosses the frame at eye height. Check the girder depth against R001 ("low girders about 10 ft").

Machinery and props:
1. **Finished-unit racks are empty:** R004 right, W04 centre, W08 right. The R004 sidecar says why: "the sim has no finished-goods stock". This needs the sim engineer first.
2. **Flywheel scale and form** against R001 centre. The photo shows large, thin spider wheels with magnets laid in, on two flat rails. The render shows small, thick discs on one round pipe rail (R001, R108, W06).
3. **R006:** chain elevator, chutes and the switch pedal are absent.
4. **Trough contents:** brass bolts stand upright, sparsely scattered (W05 lower right). The photos show heaped washers and studs.
5. **Tools:** braces float in mid-air (W07 left, W02 right; shared with the crowd builder).

Frontend:
1. **Tour waypoints.** They were chosen by a builder (the frontend agent, `world/cameras/tour.json`). All ten lie within about 80 ft of the magneto line, and W01 and W06 are the same pose. Checklist 4c says "across the plant ... unphotographed areas". The chief architect or the critic should set them.
2. **W09 pose:** see the environment builder, item 2.

### N4. What in the new scorer code could pass a builder without earning it, or block one wrongly

1. **(High) A failing leakage scan does not affect any score or pass.**
   - `check7_sourcing.ts` computes `leak` and puts it only in `details`. `score` and `pass` come from the sourcing items alone.
   - In this round the scan FAILS and check 7 still says 100 PASS. The overall is unaffected too.
   - A real target-value leak would therefore leave every check and the gate passing unless someone reads the side line.
   - Guardrail 1 is the project's hardest rule. The leakage verdict should gate check 7 (or the round), stated as a decision.
2. **(Medium) Tour provenance and coverage are not checked.** The scorer accepts any 10 waypoint renders at 3840 px. It checks neither that the poses come from a reviewed `tour.json` nor that they spread "across the plant". The builder who chose them could pick flattering views; this round's set is narrow but not flattering.
3. **(Medium) Check 5 C4d and C4e** pass on the parts-ledger rows only (D012): buffer size and parts delivery move `kpi-parts-stock-...` and `kpi-parts-arrived-...`, and nothing else in 2 simulated minutes. C4b (operation time) moves one station row only. This is as recorded, and weak evidence of "the bottleneck moves".
4. **(Blocks wrongly, high) The check 4 tour validation is broken.**
   - `check4_visual.ts` line 166 requires `sidecar.pose` to be a non-empty **string**.
   - `scorer/ui/render.ts` writes `pose` as an **object** `{position, yaw, pitch, hfovDeg}` (W01 sidecar checked).
   - So every real tour render is refused with "sidecar records no pose", and the whole file with them. The unit test (`checks456.test.ts`) never builds a tour sidecar, so this path was never exercised.
   - This is not a format error on my side: nothing in `visual.json` can change it, and editing the renders' sidecars is outside my remit. I therefore did not re-run.
   - The tour pose is also not verified against `tour.json`, unlike the matched cameras.
5. **(Biased against the builder) The blind-pair generator uses the whole S001 page scan as "the photograph."**
   - `photoFile` for R003, R004, R006 and R108 is the full page, with printed text, page number and margins.
   - In four of five pairs, the text alone names the real side, whatever the render looks like.
   - R003 and R004 both show the same page 110, so one pair holds two photos.
   - Fix: a `photoCrop` rectangle per camera file, used by `blind_pairs.ts`.
6. **(Low) Commitment.** The blind key's SHA is committed in `pairs.json`, but `renders/round-05/` and the key are untracked, and render sidecars carry no commit hash. The checks give consistency, not tamper-evidence against regeneration. A round should record the git hash of the build that rendered.
7. **(Low) "Raised" in the causal arm is any positive delta** (N2): +0.6 % counts as a correct prediction. A minimum effect (for example, larger than the seed SD of the mean) would make the arm a test.
8. **(Low) WebKit parity used a cached build** (webkit-2359) where playwright-core expects webkit-2388. It is reported, but not the engine version the library targets.
9. **(Low) Header text.** The round header still says "scorer v0.2".
10. **Dirty tree.** `--round` accepts a working tree with uncommitted changes and labels the result with HEAD. This round is clean apart from untracked QA and render files. A modified tracked file under `sim/`, `ui/` or `world/` should refuse `--round`.

Check 6 trust rule: it behaved as specified. The run was idle (peak 1.66 cores, 28 samples), and no re-measure was needed.

### N5. Check 5 per capability

All 13 pass (the scorer's recomputation agrees with the script's own pass flags). Notable evidence:
- **C3:** a real click selects a worker (`w2`, `w5`). This was the round 04 failure, now fixed.
- **C4f:** the segment adds 3 ft, a 15th station and a 15th man.
- **C5:** 1000x runs at 980 sim ms per wall ms; scrubbing reproduces identical hashes.
- **C6:** the panel equals the sim's KpiReport on 23 figures.

KPI rows that moved within 2 simulated minutes:
- **C4d (buffer size) and C4e (parts delivery):** only the four flywheel parts-stock and parts-arrived rows. No flow KPI moved.
- **C4b:** one station row.
- **C4c:** WIP and lead-time rows plus two stations.
- **C4a:** labour, WIP, lead time, workers, bottleneck, 10 stations.

**Not excellent:** 13 frames over 100 ms of 2731, largest 307.6 ms in the last 600 frames per load; 0 console errors, 0 page errors.

### N6. Check 6 raw numbers against each budget

| Budget | Measured | Met | Note |
|---|---|---|---|
| Desktop median >= 60 fps | 59.88 fps (median 16.70 ms) | NO | The cap is not shown: 13 of 1179 frames (1.19 %) are shorter than 15 ms, against at most 1 %. Every one is a catch-up frame right after a hitch, so this failure has the same cause as the 1 % low |
| Desktop 1 % low >= 45 fps | **30.47 fps** (p99 35.97) | NO | 12 frames of 28 to 39 ms at indices 50, 96, 130, 151, 199, 231, 287, 334, 389, 413, 437, 478: periodic, about every 45 frames, no frame over 39 ms. Pattern of a recurring main-thread task (my reading, not traced) |
| First interactive view <= 8 s at 50 Mbit/s | 0.54 s (2.17 MB before view, minimum wire time 347 ms) | yes | Physically consistent. The view has no workers yet: the crowd arrives in the following 22.9 MB |
| Download streamed progressively | 22.9 MB after the first view | yes | |
| Phone loads (reduced tier) | not measured | NO | No device |
| Phone >= 30 fps | not measured | NO | No device |

- **Trust:** idle (peak 1.66 cores, mean 0.73).
- **Other runs:**
  - WebGPU low: 33.3 fps 1 % low.
  - WebGPU medium: **7.95**, with frames of 304 and 816 ms.
  - WebGL2 medium: **4.40**, with 264 and 778 ms.
  - WebGPU high at 1000x: 44.4.
- **Medium tier.** Medium is again not cheaper than high (556k against 600k triangles, 236 against 233 draw calls) and has worse hitches. This is round 04 C5 item 2, still open.
- **Bundle:** 28.8 MB, against 6.15 MB in round 04 (x4.7).
- **Phone gap:** both phone budgets are unmeasured. Check 6 cannot pass until a real phone run exists (D012), even if the desktop is fixed. The owner offered a phone run; it is worth asking for once the high-tier hitch is gone.

### N7. Leakage scan and allowlist

- **0 hits in 232 files.** My independent grep of the target values in `sim/`, `ui/src/`, `world/` and `assets/` (`.json`, `.ts`, `.tsx`) also found 0, and so did a grep for chassis headline phrases (93 min, 1,212, 12.5 h, 12 h 28) in `sim/`, `ui/src/` and `world/`.
- **The one allowlist entry is stale** and fails the scan. That is the intended fail-safe working: the atlas rebuild (`c8464c7`) moved the row. The chief architect should remove the entry; it is the architect's file, not mine.
- **No tuning found in this round's inputs.** No scenario or parameter table used by a scenario changed since round 04. `sim/params/magneto_stocks.json` holds none of the 12 target values and is not read by `sim/src` or `sim/scenarios`. Calibration values are unchanged (CAL-04).
- **Guardrail 2 note:** `world/layout/anim_map.json` went from 54 unattributed numbers to 54 marked `estimate`. That satisfies the letter of the rule. Whether each carries reasoning I did not check number by number.

### N8. Blind test against the key (opened only after the picks)

| Pair | Photo | My pick | Real | Confidence | Fooled |
|---|---|---|---|---|---|
| P01 | R001 | right | right | 0.99 | no |
| P02 | R003 | left | left | 0.99 | no |
| P03 | R006 | left | left | 0.99 | no |
| P04 | R004 | right | right | 0.99 | no |
| P05 | R108 | left | left | 0.99 | no |

- **5 of 5 correct, fool rate 0 %.**
- The test was blind in the sense the schema asks for: I had seen no render or photograph of this project before picking.
- I cannot exclude prior knowledge of the famous NARA image (R001) from training.
- P02 to P05 were decided by printed page text alone (N4.5).
- P01 is the only fair pair. There the doll faces, idle hanging hands, identical white shirts and LED-like stud highlights gave it away at a glance.

### N9. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 Historical fit | **PASS (fragile)** | 77.0 / 55.1; neutral pace 54.2 / 0 (would fail); CAL-04 on all bounds; informative KPIs average 65.4 |
| 2 Holdout | n/a for slice 1 | judge only, slice-2 gate |
| 3 Causal plausibility | **PASS** | all subtests 100, causal arm on A and B (B by +0.6 %), WebKit parity (cached build) |
| 4 Lifelike visuals | **FAIL** | file refused by a scorer defect (score 0). As computed: photo 1.77 and tour 1.93 against 3.5, fool rate 0 % against 10 %, 5 of 20 photos |
| 5 Interaction | **PASS** | 13 of 13; not excellent (13 frames over 100 ms, max 307.6 ms) |
| 6 Performance | **FAIL** | trusted run: 1 % low 30.5 against 45, median not counted as 60; phone not measured |
| 7 Sourcing | **PASS on score, with a blocking hygiene failure** | 537 of 537, estimate share 71.0 %; the leakage scan FAILS on a stale allowlist entry (no real hit), which the score does not reflect (N4.1) |

**Slice 1 does not pass its gate.** Checks 4 and 6 fail on their substance. The leakage line must be green again before any gate D-entry.

### N10. Highest-value fixes per role (ranked)

**Sim engineer / scorer owner**
1. Fix the check 4 tour validation: accept the pose object, verify it against `tour.json` to the same tolerance as the matched cameras, and add a test with a real sidecar. Then re-score this round's file. Its score would be about 11.
2. `blind_pairs.ts`: crop to the photograph plate (`photoCrop` per camera file); never pair a page scan.
3. Make a failing leakage scan fail check 7, or the round. Put that in a D-entry.
4. Finished-goods stock in `view()`, so racks fill (R004, W04, W08).
5. Causal arm: require a minimum effect. Refuse `--round` with modified tracked files. Record the build commit in render sidecars. Fix the "v0.2" header.

**Crowd builder**
1. Hair cards and eye sockets; face shading in photo1914.
2. Working hands: grips on the flywheel and tools in hand, no idle hanging arms. Remove the contorted W04 and W07 poses.
3. Interpenetration between neighbours and through the flywheels (W07, W05, W02).
4. Cloth UV seams and white decals (W02, W04, W07). Shoes. Clothing variety: dark jackets, knitted cap, striped shirt.

**Lighting and materials**
1. Far-field tone in photo1914: darken and clutter the depth; no blown window band (R003, R004).
2. Kill the specular LED glints on the studs.
3. Floor dirt mask and tarpaulin texture; one floor type per room.

**Environment builder**
1. D014 background layer: second line with men (R001 left), belt canopy, tarpaulins, stock.
2. W09: check the eave and girder heights against the waypoint; W03 girder depth.
3. Belts that end on pulleys driving nothing (W10); the R006 overhead plane.

**Machinery and props**
1. Racks filled from the sim, once the sim engineer delivers item 4.
2. Flywheel diameter and spider form against R001; two flat rails on the 1913 line.
3. R006 chain elevator and chutes; trough contents heaped, not standing upright.

**Frontend**
1. Find the periodic 28 to 39 ms frame on the high tier (about every 45 frames). That alone fails both desktop budgets.
2. The medium and WebGL2 hitches (300 to 816 ms); make medium actually cheaper. Bundle growth (28.8 MB).
3. Frames over 100 ms in `check:ui` (check 5 excellent).
4. Hand tour waypoint selection to the chief architect or critic.

**Historian**
1. Camera files at relative-medium confidence (D013) for R002, R110, R111, R117 and R041, plus the plate crop rectangles. The photo-count gate needs 20.
2. A dimensioned flywheel source (scale in R001).

**Chief architect**
1. Remove the stale allowlist entry (reviewed).
2. Rule on whether a failing leakage scan gates check 7.
3. Own `tour.json`.

### N11. Five highest-value next actions overall

1. **Scorer fixes that decide whether check 4 can be measured at all:** the tour pose validation (N4.4) and plate-cropped blind pairs (N4.5). Then let the leakage verdict gate check 7 (N4.1).
2. **Crowd quality.** People score 1 to 1.5 in 14 of 15 images (W01: 2) and give away the only fair blind pair. Faces, hair, working hands, interpenetration and cloth are the biggest lever on both the rubric and the fool rate.
3. **D014 background layer, plus racks fed by the sim's finished-goods stock.** The empty hall and empty racks cost geometry, props and lighting points in every matched view.
4. **The periodic high-tier frame hitch.** It is the only thing between this build and the desktop budget (1 % low 30.5 against 45). Then the phone run with the owner.
5. **Cameras for 15 more photographs** (historian plus chief architect, D013). Without them check 4 cannot pass whatever the renders look like.

### N12. What I did not finish or could not verify

- The check 4 score of 10.97 is my arithmetic on the scorer's own displayed formula and figures, not a scorer result. The file was refused.
- I did not trace the cause of the periodic 28 to 39 ms frames; "recurring main-thread task" is a reading of the frame indices.
- I did not check each of the 54 `anim_map.json` estimates for stated reasoning.
- I did not measure flywheel diameter, worker height or girder height in the renders. Those remarks are visual judgements.
- I did not re-run anything. The tour refusal cannot be fixed from my side without editing scorer or render files.
