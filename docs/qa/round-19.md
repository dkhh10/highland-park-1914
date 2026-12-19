# QA round 19

**Read this first: how this file was made (QA critic, not generated).**

Round 19 scores `main` at `404d5307` without check 6, by the lead's instruction: the machine carried 2,518 MB of swap at every reading (D063/D170 forbid a perf measurement above 1 GB swap or load 3; only a reboot clears it). Check 6 follows as round 19b.

The scorer has no option to skip check 6 alone. `--skip-ui` skips checks 5 and 6 together, and `scorer/run.ts` refuses `--round` with `--skip-ui` ("--skip-ui is for scratch runs only; a QA round runs checks 5 and 6"). A plain `--round` would have measured check 6 under the forbidden conditions. I did not edit `scorer/`. So:

1. `npm run score -- --skip-ui` (scratch run; exit 0, 07:12 to 07:15 UTC). Its report, `scorer/out/score.md`, is pasted **unedited** below the line, header included. That is why it says "Scratch scorer run (not a QA round)" and shows checks 5 and 6 as 0 "not run". `round-19.scores.json` is the unedited copy of `scorer/out/score.scores.json` (`kind: "scratch"`, overall 49.47 with checks 5 and 6 at 0). **Neither the 49.5 overall nor the 0s are round 19 scores.**
2. Check 5 ran standalone: `npm run check:ui -- --skip-build --json docs/qa/round-19.ui.standalone.json` (exit 0) on the build of `404d5307` made by the round's first render. I applied the scorer's own unchanged check-5 functions (`scoreUiResult`, `flowEvaluations` from `scorer/checks/check5_interaction.ts`) to that file with a scratch script (`build/qa19/score_ui_standalone.ts`). Result: **100.0, pass, not excellent**. The standalone run is not bound to a scorer run id or commit (`commit: null`), unlike a `--round` run.
3. Check 6: **not measured in round 19 (conditions, see D193); the round 18 value 50.0 is carried for reference only.** It is not a measurement of this build.

| # | Check | Round 19 | Source of the figure |
|---|---|---|---|
| 1 | Historical fit | **82.4 PASS** | scorer, below |
| 2 | Holdout | judge only | |
| 3 | Causal plausibility | **99.7 PASS** | scorer, below |
| 4 | Lifelike visuals | **14.76 FAIL** | scorer, below |
| 5 | Interaction | **100.0 PASS, not excellent** | standalone run, scored with the scorer's own check-5 functions |
| 6 | Performance | **not measured in round 19** (conditions, D193); round 18's 50.0 carried for reference only | none |
| 7 | Sourcing | **100.0 PASS**; leakage 0 hits in 544 files, 2 allowlisted | scorer, below |
| | **Overall with check 6 carried** (mean of 1, 3, 4, 5, 6, 7) | **74.47** (round 18: 74.46) | 4 measured + 1 standalone + 1 carried |
| | **Overall, final** | **pending round 19b** | |
| | Information only: mean of the five measured checks (1, 3, 4, 5, 7) | 79.36 | not comparable with any earlier overall |

The 19b run should use `npm run score -- --round`. Because this file now exists, `nextRound` will name that run round 20 unless the lead renames or the scorer is told otherwise; that is Dennis's or the lead's choice, not mine.

---

# Scratch scorer run (not a QA round)

Written by `npm run score` without `--round`: a working check, not part of the QA record. Only `npm run score -- --round` writes the next `docs/qa/round-19`.

- Commit: `a4f3c27eab50db82e9e8d676839cde825cf2e9c6` (working tree had uncommitted changes)
- Date: 2026-12-19T07:15:24.600Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score` (scorer v0.5). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-08, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.variability.spread` = 0.5 (CAL-08, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.allowance.share` = 0 (CAL-08, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 82.4 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 99.7 | PASS | 1 failure line(s), see below |
| 4 | Lifelike visuals | 14.8 | FAIL | photo rubric 1.98 (8 photos), tour rubric 2.34 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos; FLAG (no score effect): render tier not compared: check 6 measured no desktop run |
| 5 | Interaction | 0.0 | FAIL | not run: skipped by --skip-ui (scratch run) |
| 6 | Performance | 0.0 | FAIL | not run: skipped by --skip-ui (scratch run) |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **49.5** | |  |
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

Browser used for parity: playwright channel chrome 159.0.8154.110 (Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36).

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

photo rubric 1.98 (8 photos), tour rubric 2.34 (10 waypoints), fool rate 0.0 %; FLAG: 8 < 20 reference photos; FLAG (no score effect): render tier not compared: check 6 measured no desktop run

Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).

| Gate | Met | Measured |
|---|---|---|
| photo rubric >= 3.5 | NO | 1.98 |
| tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5 | NO | 10 waypoints; rubric 2.34 |
| fool rate >= 10 % | NO | 0.0 % (0 of 8) |
| blind test was blind | yes | viewer QA critic (Opus 5.5), round 19; before picking had opened only renders/round-19/blind/P01..P08.png, no enlargement (no round-19 or earlier render image, no reference photo file, no progress snapshot, no renders/dev image, not pairs.json, no blind key of any round; the blind-pairs log was filtered so its camera lines were not read); no tone statistics run before the picks; had read round-18.md (with its critic's notes and per-plate tells), round-18.picks.md, the round-18 critic's notes script and part of round-18.visual.json, D188 to D193 describing the renders in words and figures, the render logs (path, size, sim hash) and four sidecar fields (commit, tree clean, tier, backend); picks recorded in docs/qa/round-19.picks.md and committed (a4f3c27e) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 18's words for the renders matched several pairs. had not seen the images |
| at least 20 reference photos scored (checklist 4) | NO | 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect) |

| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|---|
| R001 | renders/round-19/R001_A_t1800_photo1914.png | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 |
| R002 | renders/round-19/R002_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R003 | renders/round-19/R003_B_t1800_photo1914.png | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| R004 | renders/round-19/R004_B_t1800_photo1914.png | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 |
| R108 | renders/round-19/R108_A_t1800_photo1914.png | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 |
| R110 | renders/round-19/R110_B_t1800_photo1914.png | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 |
| R111 | renders/round-19/R111_B_t1800_photo1914.png | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 |
| R112 | renders/round-19/R112_B_t1800_photo1914.png | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 |

| Waypoint | Render | Width | Mean |
|---|---|---|---|
| W01 | renders/round-19/tour/W01_A_t1800_colour.png | 3840 | 2.42 |
| W02 | renders/round-19/tour/W02_A_t1800_colour.png | 3840 | 2.17 |
| W03 | renders/round-19/tour/W03_A_t1800_colour.png | 3840 | 2.17 |
| W04 | renders/round-19/tour/W04_A_t1800_colour.png | 3840 | 2.33 |
| W05 | renders/round-19/tour/W05_A_t1800_colour.png | 3840 | 2.42 |
| W06 | renders/round-19/tour/W06_B_t1800_colour.png | 3840 | 2.58 |
| W07 | renders/round-19/tour/W07_B_t1800_colour.png | 3840 | 2.25 |
| W08 | renders/round-19/tour/W08_B_t1800_colour.png | 3840 | 2.50 |
| W09 | renders/round-19/tour/W09_B_t1800_colour.png | 3840 | 2.42 |
| W10 | renders/round-19/tour/W10_B_t1800_colour.png | 3840 | 2.17 |

Tour waypoints (check 4c, world/cameras/tour.json): approved. Approved by: chief architect (Claude Fable 5.2), 2026-12-12: nine waypoints as approved 2026-12-10 at commit beb55af; W09 moved (D047) and its new view seen in renders/dev/fe/r09/W09_old_left_new_right.jpg; approval hash 5e1760b2f89e443d..., waypoints now 5e1760b2f89e443d... (`npm run tour:hash`). 10 waypoints, bounding box X 521-614 ft, Y 131.5-190 ft; built slice (bldg.shop.transmission_assembly) X 503-627 ft, Y 133-170 ft; share of the slice's floor box inside the waypoint box 75.0 %; waypoints inside the slice box 8 of 10. Same-pose pairs (within 1 m and 10 deg): none.

Build commits recorded by the scored renders: 404d5307e6: 18.

Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: high/webgpu: 18; check 6 measured the desktop budgets at no desktop run. **FLAG: render tier not compared: check 6 measured no desktop run.**

Blind test: viewer QA critic (Opus 5.5), round 19; before picking had opened only renders/round-19/blind/P01..P08.png, no enlargement (no round-19 or earlier render image, no reference photo file, no progress snapshot, no renders/dev image, not pairs.json, no blind key of any round; the blind-pairs log was filtered so its camera lines were not read); no tone statistics run before the picks; had read round-18.md (with its critic's notes and per-plate tells), round-18.picks.md, the round-18 critic's notes script and part of round-18.visual.json, D188 to D193 describing the renders in words and figures, the render logs (path, size, sim hash) and four sidecar fields (commit, tree clean, tier, backend); picks recorded in docs/qa/round-19.picks.md and committed (a4f3c27e) before any other image was opened. Knowledge of the famous R001 NARA image from training cannot be excluded. Round 18's words for the renders matched several pairs., blind; fooled 0 of 8.

| Pair | Photo | Pick | Confidence | Real | Fooled |
|---|---|---|---|---|---|
| P01 | R003 | left | 0.94 | left | no |
| P02 | R110 | right | 0.95 | right | no |
| P03 | R004 | left | 0.92 | left | no |
| P04 | R108 | right | 0.95 | right | no |
| P05 | R112 | left | 0.96 | left | no |
| P06 | R002 | right | 0.9 | right | no |
| P07 | R111 | left | 0.96 | left | no |
| P08 | R001 | right | 0.99 | right | no |

Not met:

- photo rubric >= 3.5: 1.98
- tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.34
- fool rate >= 10 %: 0.0 % (0 of 8)
- at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)

## Check 5: Interaction

not run: skipped by --skip-ui (scratch run)

## Check 6: Performance

not run: skipped by --skip-ui (scratch run)

Phone records (docs/qa/phone/, entered with `npm run phone:record`): **phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified).**

| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/qa/phone/round-07.phone.json | yes | df1c81cbc9: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 58.8 | 28.2 | 3580 | 60 of 60 s | 6.5 | yes | owner, read from a screenshot by the chief architect, 2026-12-10T08:41:33.767Z |
| docs/qa/phone/round-17.phone.json | yes | 6b4fbb40c1: stale | no | Safari 27.2 (iPhone, iOS 18.7 as reported); 440x956@3 | low / webgl2 | 440x796 | 27 | 11.1 | 1593 | 60 of 60 s | 33 | yes | Dennis, 2026-12-16T13:58:54.462Z |

- docs/qa/phone/round-07.phone.json: built at df1c81cbc9; 789 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted
- docs/qa/phone/round-17.phone.json: built at 6b4fbb40c1; 252 build input(s) changed since (assets/char/char.worker.anim.json, assets/char/char.worker.b1.far.glb, assets/char/char.worker.b1.glb, ...): stale, not counted

## Check 7: sourcing

Items passing: 896 of 896 (item score 100.0; pass only at 100 % and a clean leakage scan). Check 7 score 100.0.
- Parameter references in scenarios: 224 of 224 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 670 of 670 name a source id that resolves in docs/sources.md (136 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more); D023 (S001, S106, S107, S142, S143, S144, S147, S151, S152, S161, S162, S163, S164, S165, S168, S312, S314, S319, S320, S321, S322, S328, S329, S331, S332, S333, S334, S336, S337, S338, S343, S346, S364: names two or more).
- All tables: 564 entries (sourced 142, gap 72, derived 11, estimate 336, fitted 3); estimate share 68.3 % of valued entries, derived 2.2 %.
- Used by scenarios: 162 entries (sourced 36, estimate 117, derived 6, fitted 3); estimate share 72.2 % of valued, derived 3.7 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_early_speed60.json: 89 of 89 sources resolve; sensitivity/magneto_B_onesided.json: 89 of 89 sources resolve.
- World layout values (v0.5: unattributed numbers are a failure line above 0; not part of the score): 6948 numbers in world/layout/*.json: sourced 856 (12.3 %), estimate 6092 (87.7 %; 2104 by per-item photo provenance), unattributed 0 (0.0 %; 0 unresolved); not sourced 87.7 %. Line met. Per file in the diagnostics section.

### Leakage scan: PASS (0 hit(s) in 544 files; 2 allowlisted hits)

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
| background_se.json | 2104 | 0 | 2104 (2104) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| chassis_B.json | 70 | 42 | 28 (0) | 0 (0) | 60.0 % | 40.0 % | 0.0 % | 40.0 % |
| clip_exclusions.json | 828 | 0 | 828 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| crowd_stagger.json | 11 | 0 | 11 (0) | 0 (0) | 0.0 % | 100.0 % | 0.0 % | 100.0 % |
| dressing_se.json | 2354 | 58 | 2296 (0) | 0 (0) | 2.5 % | 97.5 % | 0.0 % | 97.5 % |
| magneto_A.json | 401 | 211 | 190 (0) | 0 (0) | 52.6 % | 47.4 % | 0.0 % | 47.4 % |
| magneto_B.json | 272 | 64 | 208 (0) | 0 (0) | 23.5 % | 76.5 % | 0.0 % | 76.5 % |
| magneto_B_early.json | 316 | 64 | 252 (0) | 0 (0) | 20.3 % | 79.7 % | 0.0 % | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 (0) | 0 (0) | n/a | n/a | n/a | n/a |
| plant.json | 538 | 417 | 121 (0) | 0 (0) | 77.5 % | 22.5 % | 0.0 % | 22.5 % |
| **all** | 6948 | 856 | 6092 (2104) | 0 (0) | 12.3 % | 87.7 % | 0.0 % | 87.7 % |

## Failures in plain words

- Check 3: magneto_B bottleneck: causal arm: relieving the named bottleneck magneto.B.s10 (operations of magneto.B.s10 at 1/1.5 of their time) did not raise throughput above run-to-run noise: 1107.70 -> 1114.80 units per shift (gain 7.10, noise threshold 8.32 = larger seed SD; mean of seeds 1,2,3,4,5,6,7,8,9,10); the named bottleneck is not what limits the line; paired view (information only): mean per-seed difference 7.10, paired t 5.56 (df 9), one-sided p 0.00018
- Check 4: photo rubric >= 3.5: 1.98
- Check 4: tour complete (10 waypoints at >= 3840 px) with rubric >= 3.5: 10 waypoints; rubric 2.34
- Check 4: fool rate >= 10 %: 0.0 % (0 of 8)
- Check 4: at least 20 reference photos scored (checklist 4): 8 scored; 9 matched cameras in world/cameras/ (per-slice reading pending the chief architect)
- Check 5 (Interaction): not run: skipped by --skip-ui (scratch run).
- Check 6 (Performance): not run: skipped by --skip-ui (scratch run).

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus 5.5) on 2026-12-19. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md`. No web request, no download, no Blender, no worktree. All scored renders are of `404d5307` (`git rev-parse HEAD` matched at the start; sidecars `treeClean: true`, tier high). The sim hashes equal round 18's: 64cb68d15d545507 for State A and f28918d7f25d02ad for State B. The scorer header names `a4f3c27e`, my commit of the picks file (docs only). The "uncommitted changes" there are my untracked round-19 inputs.

**Scope of the change since round 18.** Round 18 scored `7f9a5f23`. Between it and `404d5307` are 59 commits, D188 to D193: the R004 western haze (light pass 39), grit, hanger drips and the W07 speck fix (light pass 40), varied flywheel stacks followed by round wheels with a re-bake, crowd r33 (work boots; the R003 geared-driver pose), the floor reflection occlusion and the sourced shoulder width (light pass 41), and the frontend's frame-time recovery. **No file under `sim/` or `scorer/` changed.**

**Machine.** On mains throughout. Swap was 2,518 MB at every reading. Load 1 was 5.8 at the start (07:02 UTC). It then rose to **94 to 99 by 07:10 to 07:11**: two Blender processes (pids 34073 and 34504, not mine; other agents' worktrees, as the lead said to expect), plus `corespotlightd`, `photoanalysisd` and `mediaanalysisd`. Load was 49 at the start of the scorer and 41 at its end. None of this changes the deterministic renders or checks 1, 3, 4 and 7. It does bear on check 5's frame figures (N5). Nothing listened on 5391. On 7265, Dennis's node listener (pid 54424) was running, and I did not touch it.

**Method (round 18's, with check 6 left out).**
1. Rendered the eight matched views (photo1914, t = 1800 s, seed 1, 1600 px), the ten waypoints (colour, 3840 px), the critic-only colour R001, R004 and R108, and the two close poses (`build/qa19/render_all.sh`, the round 18 script with 18 changed to 19; exit 0). I opened no image while doing this.
2. `npm run blind:pairs -- --round 19 --photos R001,R002,R003,R004,R108,R110,R111,R112`, with its log filtered so I did not read the camera-to-pair lines. I opened only `renders/round-19/blind/P01..P08.png`, with no enlargement. I wrote `docs/qa/round-19.picks.md` and committed it (`a4f3c27e`) before opening anything else.
3. Check 5 standalone (N5).
4. Scored the matched views on sheets of plate | round 18 | round 19 (`build/qa19/sheet_*.jpg`, scratch; the plates are reference only). Scored the tour on round 18 | round 19 pairs (`build/qa19/W*_r18_r19.jpg`). Also used pixel-difference grids (`build/qa19/pdiff.log`), crops (`renders/round-19/critic/*_r18_r19.jpg`) and tone statistics (`renders/round-19/critic/tone_stats_round19.json`, `tone_r18_r19.txt`), all taken after the picks.
5. Wrote `round-19.visual.json`, then ran the scorer with `--skip-ui` (see the top of this file).
6. `npm run check:photo -- --skip-build`, information only (N8).

### N1. Rounds 16 to 19, as measured

| Check | R16 | R17 | R18 | R19 | Change R18 → R19 |
|---|---|---|---|---|---|
| 1 Historical fit, fitted pace 0.75 (average / lowest KPI) | 82.4 / 62.1 | 82.4 / 62.1 | 82.4 / 62.1 | **82.4 / 62.1 PASS** | 0 (no `sim/` change; CAL-08 still NOT CONVERGED, all three fitted values on their bounds) |
| 1 at neutral pace 1.0 (unscored) | 60.4 / 0.0 | 60.4 / 0.0 | 60.4 / 0.0 | **60.4 / 0.0, would fail** | 0 |
| 2 Holdout | judge only | judge only | judge only | judge only | - |
| 3 Causal plausibility | 99.7 | 99.7 | 99.7 | **99.7** | 0; the State B causal arm is 7.10 < 8.32 for the fifteenth round; parity now on Chrome 159 (was 158), still identical |
| 4 Visuals | 14.64 | 14.76 | 14.70 | **14.76** (photo 1.98, tour 2.34, fooled 0 of 8) | **+0.06** (W08 props 2.5 → 3) |
| 5 Interaction | 100 | 100 | 100, not excellent | **100, not excellent** (standalone; C4d and C4e supply effect only); **9 of 4,914 frames > 100 ms, max 250 ms** | score 0; frames worse (N5) |
| 6 Performance | 33.3 | 16.7 | 50.0 | **not measured** (round 18's 50.0 carried for reference only) | - |
| 7 Sourcing | 100 | 100 | 100 | **100**; leakage 0 hits in 544 files, 2 allowlisted | 0 |
| **Overall (builders)** | **71.67** | **68.91** | **74.46** | **74.47 with check 6 carried; final pending 19b** | +0.01, all of it check 4 |

**Nothing moved except a half step at W08.** Checks 1, 3 and 7 gave the same figures as round 18, to the last digit. Check 4 gained 0.06, inside my estimated repeatability of about ±0.2. The blind test gave the same picks at the same confidence on every plate. This round has one real gain: three of round 18's seven named regressions are fixed and two are reduced (N3). But at the plates' scale those faults did not drive any pick.

### N2. Check 4, rubric line by line

| View | Geo | Mat | Light | People | Props | Period | Mean R19 | R18 | Change | What moved (pixels changed, grey > 8) |
|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 7.2 %, bottom right: the floor beside and under the troughs is darker (reflection occlusion, D192). Bottom third 4.11 → 3.98 and near field 4.42 → 4.32 times the plate (`critic/R001_nearfloor_r18_r19.jpg`) |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 0.14 % |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 | 1.92 | 0 | 3.0 %: **the pale man's forearm no longer crosses his face** (`critic/R003_centre_r18_r19.jpg`). He is still the brightest shape in the centre |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | 2.17 | 2.17 | 0 | 8.6 %: **the stacks are round, ringed, darker and of varied height**, where round 18 had them near-white and square (`critic/R004_stacks_r18_r19.jpg`). They now print darker than the plate's pale stacks |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | 2.08 | 2.08 | 0 | 0.88 % |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | 2.00 | 2.00 | 0 | 0.94 % |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | 1.75 | 1.75 | 0 | 2.1 %: stacks at the top left are now round; the pale near man is unchanged (D192) |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | 1.92 | 1.92 | 0 | 1.2 %: stacks |
| W01 | 2.5 | 2 | 2 | 2 | 3 | 3 | 2.42 | 2.42 | 0 | 3.4 %: the floor under the line is slightly darker |
| W02 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | 2.6 %: **the toe-shaped feet are now boots** (`critic/W02_boots_r18_r19.jpg`). Held at 1.5: the row still shares one trunk bend and arm set |
| W03 | 2 | 1.5 | 2 | 1.5 | 3 | 3 | 2.17 | 2.17 | 0 | 1.0 %: the near floor is still clean, unworn planks (D189 ruling 1 noted) |
| W04 | 2.5 | 2.5 | 2.5 | 1.5 | 2 | 3 | 2.33 | 2.33 | 0 | 4.8 %: the far west wall is in haze and the window grid is fainter; it reads as aerial perspective, with no edge (`critic/W04_farwall_r18_r19.jpg`) |
| W05 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | 2.4 % |
| W06 | 2.5 | 2.5 | 2.5 | 2 | 3 | 3 | 2.58 | 2.58 | 0 | 7.8 %: the stacks are round and varied; props were already at 3 |
| W07 | 2.5 | 2 | 2.5 | 1.5 | 2 | 3 | 2.25 | 2.25 | 0 | 6.7 %: **the specks are far fewer and greyer, and a few remain** (`critic/W07_floor_r18_r19.jpg`). The boots read as soleless slippers (`critic/W07_boots_r18_r19.jpg`) |
| **W08** | 2.5 | 2.5 | 2.5 | 1.5 | **3** | 3 | **2.50** | 2.42 | **+0.08** | 11.2 %: **the stacks, a quarter of the frame, were pale identical octagonal blocks and are now round wheels of varied tone and height** (`critic/W08_stacks_r18_r19.jpg`) |
| W09 | 2.5 | 2 | 2.5 | 2 | 2.5 | 3 | 2.42 | 2.42 | 0 | 2.6 %: **the panes are unchanged** (`critic/W09_panes_r18_r19.jpg`) |
| W10 | 2.5 | 2 | 2 | 1.5 | 2 | 3 | 2.17 | 2.17 | 0 | 1.4 % |

Photo mean **1.98** (1.98); tour mean **2.34** (2.33); all 18 views **2.181** (2.176). As in rounds 16 to 18, I moved a score only where a named fault went away, or a new one appeared, and it mattered at the view's scale. Round 18 had held W02, W07 and R003 people, and W06 props, without charging the toe-feet, forearm or stack faults to them. So fixing those faults does not lift those scores. W08 props is the one place where the fixed fault was a large part of the frame.

**Tone against the plates** (same measure as rounds 09 to 18; render / plate median luma; not a target under D082). Mean |log2| for the frame went 0.374 → **0.390**, top 0.349 → 0.356, middle 0.464 → **0.492**, bottom 0.655 → 0.644 and near field 0.686 → 0.706. Four of the five zones moved further from the plates and one came closer. Closer: R001 bottom 4.11 → 3.98 and near field 4.42 → 4.32. Further: R111 middle 2.54 → 2.63, bottom 2.93 → 3.00 and near field 3.05 → 3.07; R112 near field 1.43 → 1.49; R003 frame 1.10 → 1.15 and top 1.20 → 1.24; R004 frame 1.03 → 1.06 and top 1.07 → 1.10.

### N3. Round 18's regressions, item by item

| Round 18 item | Round 19 | Evidence | Ruling on record |
|---|---|---|---|
| Near-floor wear lost (W03 stains and chips, W02 chips, W01 oil shadows) | **unchanged** (W03 materials held at 1.5) | `build/qa19/W03_r18_r19.jpg`: 1.0 % of pixels moved, near floor still clean | **D189 ruling 1:** the lost wear was phantom wear stamped from overhead pipes and pulleys, and will not be restored. I score what I see: under a working 1913 line, a near floor with no oil, swarf or chips is not plausible. Pass 40's hanger drips do not show at W03's near floor. |
| W07 near-black specks | **mostly fixed** | `critic/W07_floor_r18_r19.jpg`: the clusters are far fewer and grey-brown rather than black; a few dark specks remain beside the near man's foot | D189 ruling 6 (key light capped at its share of the bake) |
| Pale, perfectly regular stacks (R004, W06, W08) | **fixed as to "pale"; "regular" reduced** | `critic/R004_stacks_r18_r19.jpg`, `critic/W08_stacks_r18_r19.jpg`: round, ringed, darker, varied heights, loose wheels. Still plain cylinders on an even rack grid | D190, D193. **New effect:** in R004 the stacks now print darker than the plate's pale stacks. D193 says brightness is judged against the path trace, not the plate. |
| W09 flat pale-blue panes | **unchanged** | `critic/W09_panes_r18_r19.jpg` | D189 ruling 7: the path trace shows the same pane (runtime/PT 1.15); no fix |
| Toe-shaped shoes (W02, W07) | **fixed** | `critic/W02_boots_r18_r19.jpg`: boots with a rounded toe. **Residual:** at W07's distance they read as soft, soleless slippers with no heel, and the leg narrows to a bare shaft between the trouser hem and the boot (`critic/W07_boots_r18_r19.jpg`) | D190; D190 queues "trouser hems inside the boot shafts" |
| R003 forearm across the face | **fixed** | `critic/R003_centre_r18_r19.jpg`: the face is clear beside the raised arm. He is still in a white shirt and apron and is the brightest shape in the centre, with his head tipped back | D190, D191 |
| Pale near man (R111, R112) | **unchanged**; R111 near field 3.05 → 3.07 and R112 1.43 → 1.49 times the plate | sheets R111 and R112 | **D192:** over-exposure of the nearest man matches period flash practice (dose for the working row, S001 p.227). I note that the plates of R111 and R112 show no man printed this way, and he still decides both pairs (P05, P07 at 0.96). |

Of the seven items: **two fixed** (toe shoes, R003 forearm), **two mostly fixed** (stacks: pallor gone, regularity reduced; W07 specks: mostly gone), **three unchanged, each under a ruling** (W03 wear, D189; W09 panes, D189; pale near man, D192). **None is worse.**

### N4. Blind test against the key (read only through the scorer's table)

**8 of 8 correct, fool rate 0 %, the twelfth round at 0.** Mean confidence 0.946, the same as round 18. The confidence per plate is identical to round 18 on all eight: R001 0.99, R002 0.90, R003 0.94, R004 0.92, R108 0.95, R110 0.95, R111 0.96, R112 0.96. The words I wrote for each pair are round 18's tells, with one change. In the R004 pair (P03) the stacks no longer read as pale and regular, so round 18's fourth tell is gone. The other three tells (open, evenly lit aisle; regular lamp row; plank floor in perfect perspective) decided it at the same 0.92. The fixes this round are close-range faults (feet, a forearm, specks). None of them is visible at the half-height the pairs are shown at. **I do not expect any plate to fool a strict viewer until the cap family, the pale near man, the tidy benches and the evenly lit plank floor change.**

### N5. Check 5 (standalone)

- **13 of 13 capabilities pass, score 100**, by the scorer's own functions applied to the standalone file. Not excellent: C4d and C4e still show a supply effect only (no flow row beyond seed noise), as in rounds 16 to 18.
- **Frames: 9 of 4,914 over 100 ms including loads, 7 excluding loads; max frame 250.0 ms; max of the last 600 per load 233.4 ms.** Round 18 scored 0 of 3,355, with a max of 83.3 ms. **This is worse as measured.** The run (07:07 to 07:10 UTC) coincided with load 1 going from 6.8 to 94 (two Blender processes from other agents, plus the Spotlight and photo-analysis daemons), with 2.5 GB in swap. The 1x check read 0.841 sim ms per wall ms (round 18: 0.997). I did not repeat it on a quiet machine, so I cannot separate the build from the conditions. **Re-run check 5 in round 19b** on the rebooted machine before reading this as a regression of the build.
- Console errors 0, page errors 0.

### N6. New regressions and new faults (with crops)

Ranked by what a viewer sees:
1. **Boots read as soleless slippers at close range, and a bare, narrowed shaft shows between trouser hem and boot** (W07; `critic/W07_boots_r18_r19.jpg`). This is the replacement for the toe feet. It is better than toes, but not yet a 1913 work boot, which would have a heel, a welt and laces. D190 has queued the hem part.
2. **Tone further from the plates in four of five zones** (frame 0.374 → 0.390, middle 0.464 → 0.492). The largest moves are at R111 and R112, where the pale near man and the bench sit.
3. **R004 stacks now print darker than the plate's stacks.** The plate's stacks are the palest objects in their region; ours are now mid-grey. D193 records this and asks lighting to check the stack band against the path trace.
4. **Flywheel stacks are plain cylinders** with no pockets, hub or rim (W08 at 3840 px). They read as drums or cheese wheels at close range. D193 lists faint box-projection seams at 45°; I did not see them at the crop's scale.
5. **Check 5 frame figures worse as measured** (N5), with a conditions caveat.
6. **Unchanged and still open:** overhead belt pulleys read as polygons (W04, W06, W10; D193 "remaining"); check 1 at neutral pace 60.4 / 0.0; check 3's State B causal arm (fifteenth round); 8 of 20 reference photos; phone not counted (both records stale: 789 and 252 build inputs changed).

No new defect at an edge, seam or haze boundary. The W04 and R004 western haze reads as plain aerial perspective.

### N7. Where check 4's points go, ranked

Check 4 = mean(R, F) = mean(29.51, 0) = 14.76; R = 100 × (2.181 − 1) / 4 over 18 images.

| Rank | Cause | Measured | Cost (points of 100) |
|---|---|---|---|
| 1 | **Fool rate 0 %** (8 of 8 correct, mean confidence 0.946, twelfth round at 0) | F = 0 | up to 50 (10 % = +12.5) |
| 2 | **People** (photo 1.63, tour 1.70): one cap family and one lean (R001, R108, R110); the pale near man from behind (R111, R112); the pale centre man (R003); smooth mask faces; W02's shared trunk; slipper boots | 1.67 | 3.8 |
| 3 | **Materials** (photo 1.63, tour 2.10): clean, bright plank floors (R001 near field 4.3 times the plate); W03's near floor without wear | 1.89 | 3.3 |
| 4 | **Lighting** (photo 1.81, tour 2.30): deep vistas lit evenly; R001 and R111 too bright | 2.08 | 3.0 |
| 5 | **Geometry** (photo 1.88, tour 2.45): regular empty roof grid; R004's open deep aisle; polygonal pulleys | 2.19 | 2.7 |
| 6 | **Props** (photo 1.94, tour 2.50): tidy, sparse benches against the plates' tangles | 2.25 | 2.7 |
| 7 | Period | 3.00 | 1.0 |
| - | 8 of 20 reference photos | gate | blocks a pass whatever the score |

Check 4 over eight rounds: 14.35, 14.47, 14.58, 14.76, 14.64, 14.76, 14.70, **14.76**. **Verdict: flat.** The merges since round 18 fixed faults that round 18 named at close range. None of them changed a blind pick or a plate-scale tell.

### N8. Guardrails and scorer coverage

1. **Leakage: 0 hits in 544 files, 2 allowlisted** (the same two SHA-256 lines, D183). I also grepped every line added under `sim/`, `world/`, `ui/` and `assets/` since `7f9a5f23` (2,861 lines, binaries excluded) for the magneto targets and for the public chassis figures 728, 748, 1212 and 93, with hex neighbours excluded. No hit. `sim/` and `scorer/` are unchanged. This is not a slice 2 leakage check.
2. **Tuned inputs: none toward a KPI that I found.** Values set against a reference image:
   - `negative.shoulderWidth_log` 0.2 → 0.25 (D192). It is now sourced (S365 Hurter and Driffield 1890; S334 Davis and Walters 1922), but "fitted in this model's softplus form" to four period curves whose best range was 0.16 to 0.30 (median about 0.22 to 0.25). 0.25 is the top of that median band. It is still marked `estimate`, confidence low-medium. D192 states it was not chosen for its effect on the render. I have no evidence otherwise. I record that the chosen value sits at the top of the median band and that the same pass's stated goal concerned the near man's print.
   - `flash.perCamera.*.subject_src` was **re-labelled without re-measurement**: from "the man nearest the lens axis inside the frame" to "the principal object on the lens axis (the working row the plate shows)". The values are unchanged (R002 2.93 m, R003 4.77, R108 4.23, R110 4.22, R111 5.88, R112 4.13). The new label states a different definition, but the number is still the one measured under the old definition. For R111 the two may coincide; for R002 (2.93 m) I cannot tell from the file. **Low severity, guardrail 2 (provenance): re-measure under the new definition, or say in the label that the old measurement stands for it.**
   - The flywheel stack variation (`world/src/stackVary.ts`, seeded loose wheels, tone mean 0.818) and the hanger-drip `perHanger` values (seed 1940, pan share 0.3, low 0.35) are `estimate` with reasons and no source. They are layout dressing outside check 7's parameter count, and the dressing counts went up: layout numbers 6,804 → 6,948, estimate share 87.4 % → 87.7 %.
3. **Unsourced, outside check 7's reach (unchanged from round 18):** check 7 counts neither `world/lighting/` nor `world/materials/`. The new material entries (`gritDry`, `gritWetOil`, `mat.cast_iron_machined_stock`) carry reasons but no `docs/sources.md` id. Neither does `maxRatio = 10` (D115).
4. **Records against measurement:**
   - D190: "no forearm crosses a face in R003". Confirmed.
   - D193: "the stacks print darker and lower in contrast in R004". Confirmed.
   - D189: "W07 near-black specks fixed". Mostly confirmed; a few dark specks remain.
   - D193: "at most 1 grey level, on ≤ 0.002 % of pixels" (fe-margin plates). I did not test this separately; R002 moved 0.14 % in total.
5. **Scorer coverage (proposal for Dennis, not a change):** the scorer has no way to run a numbered round without check 6. That forced a scratch run, a standalone check 5 and a hand-assembled round file. That is weaker evidence than a `--round` run: the check 5 result is not bound to a run id or commit. A `--skip-perf` (round-allowed, check 6 written as "not measured: <reason>") would let a conditions-limited round stay machine-recorded.
6. **`check:photo` (information only):** see the line added at the end of this file.

### N9. Slice 1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 | **PASS (fragile)** | 82.4 / 62.1 fitted; 60.4 / 0.0 at neutral pace would fail |
| 2 | n/a (judge) | |
| 3 | **PASS** | 99.7; State B causal arm below noise |
| 4 | **FAIL** | photo 1.98, tour 2.34, fool rate 0 %, 8 < 20 reference photos |
| 5 | **PASS** | 13 of 13 (standalone); not excellent |
| 6 | **not measured** | round 19b |
| 7 | **PASS** | 896 of 896; leakage clean |

**Slice 1 does not pass its gate:** check 4 fails, and check 6 is open.

### N10. Highest-value fixes per role (ranked)

**Chief architect**
1. **Run round 19b after a reboot:** check 6 and a repeat of check 5. Check 5's frame figures in this round were taken at load 94 (N5). Decide how 19b is numbered, since `nextRound` will call it 20.
2. Take N8.5 to Dennis (`--skip-perf` for conditions-limited rounds), together with round 18's open check 6 proposals (a) and (b).
3. Check 4 is flat for eight rounds. The fixes that land are close-range faults the blind pairs cannot see. Put the next crowd and lighting effort on the plate-scale tells: the cap family and lean, the pale near man, the tidy benches, and the evenly lit plank floor.
4. Phone run on the current build (both records stale).

**Crowd builder**
1. **Cap and lean variety at R001, R108 and R110** (one cap family at one lean; a blind tell in three pairs for many rounds).
2. **The pale near man at R111 and R112** (and the pale centre man at R003). Lighting has ruled the exposure correct (D192), so the lever left is the subject: his dress or stance, within the plates' sourced proportions. Two pairs are decided by him at 0.96.
3. Boots: add a heel, a sole and laces, and close the gap between hem and boot (W07; D190 queue).

**Lighting and materials**
1. The R111 and R112 bench zones: middle and bottom are 2.6 to 3.0 times the plate and moved further this round. Check them against the path trace.
2. Floor tone: R001's near field is still 4.3 times the plate after the occlusion pass, and the plank floor is evenly lit everywhere (a tell in five pairs).
3. Check the R004 stack band against the path trace, as D193 asks. The stacks now print darker than the plate's.
4. W03: a 1913 near floor under a working line needs some wear (oil, swarf). D189 removed the phantom form; a sourced form is still missing.

**Machinery / environment**
1. Bench density at R110, R111, R112 and R003: still tidy and sparse against the plates' tangles. This is the props tell in four pairs.
2. Flywheel stacks: add the pockets, hub and rim at lod0 and lod1 so they read as flywheels at close range (W08).
3. Overhead belt pulleys read as polygons (W04, W06, W10; D193 remaining).

**Frontend / performance**
1. Round 19b check 6 on a rebooted machine, then re-run check 5. If 9 frames over 100 ms (max 250 ms) reproduce on a quiet machine, find them. Round 18 had 0.
2. The far-crowd vertex shader (71 texture reads), per D193's next item.
3. Phone (low tier, WebGL2) before the owner's next run.

### N11. What I did not finish or could not verify

- **Check 6:** not measured (lead's scope, conditions). The overall is final only after 19b.
- **Check 5 on a quiet machine:** not done. The frame figures are confounded with load 94 and 2.5 GB of swap.
- **A numbered `--round` run:** not possible without check 6 (N8.5). The scores file is the scratch file.
- **Phone:** I have no device.
- **The 45° box-projection seams on the stacks (D193):** not seen at my crops' scale; not ruled out at other distances.
- **The repeatability of my rubric** is estimated (about ±0.2), not measured. The +0.06 is inside it.
- **The John R room (slice 2):** not rendered this round.
- **Blindness:** as stated in the picks file. I had read round 18's words for each render and D188 to D193's descriptions of the changes, including "the stacks print darker" (D193). That may have shaped my P03 description, but it did not shape the pick.

Rough token use for this round: about 150k (Opus 5.5).

**`check:photo` result (information only, run after the scorer, 07:16 to about 07:35 UTC):** curve 20/20 PASS (WebGPU). All 17 fixed points of R001, R003 and R004 are in band (0.963 to 1.031 against tolerance 0.2). Exit FAIL only because of R108's stale reference (camera hash 40aaf32bd656 against 18e2228df035), the same as rounds 17 and 18. `scorer/ui/fixed_points.json` is untouched.
