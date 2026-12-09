# QA round 04: scorer output

- Commit: `6c1d07526d96aa3b342bdaac67707f7d3fb39060`
- Date: 2026-12-09T10:22:18.381Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score -- --round` (scorer v0.2). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.variability.spread` = 0.5 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.allowance.share` = 0 (CAL-04, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 77.0 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 100.0 | PASS |  |
| 4 | Lifelike visuals | 0.0 | FAIL | not run: no docs/qa/round-04.visual.json (critic rubric and blind test not done; no 3D world yet) |
| 5 | Interaction | 0.0 | FAIL | ui/ exists but the Playwright suite is not wired into the scorer yet |
| 6 | Performance | 0.0 | FAIL | not built: no 3D client and no perf run output |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **46.2** | | |
| | Leakage scan (part of check 7) | 0 hit(s) | PASS | 5 allowlisted hit(s) |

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

| Scenario | Seed | Checkpoints equal | KPI report equal | Events (Node / browser) | Snapshot replay equal |
|---|---|---|---|---|---|
| magneto_A | 1 | 8 of 8 | yes | 970852 / 970852 (same digest) | yes |
| magneto_B | 1 | 8 of 8 | yes | 139317 / 139317 (same digest) | yes |
| magneto_B_early | 1 | 8 of 8 | yes | 174624 / 174624 (same digest) | yes |

## Check 4: Lifelike visuals

not run: no docs/qa/round-04.visual.json (critic rubric and blind test not done; no 3D world yet)

## Check 5: Interaction

ui/ exists but the Playwright suite is not wired into the scorer yet

## Check 6: Performance

not built: no 3D client and no perf run output

## Check 7: sourcing

Items passing: 510 of 510 (score 100.0; pass only at 100 %).
- Parameter references in scenarios: 148 of 148 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 361 of 361 name a source id that resolves in docs/sources.md (60 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 345 entries (sourced 134, gap 72, derived 6, estimate 130, fitted 3); estimate share 47.6 % of valued entries, derived 2.2 %.
- Used by scenarios: 131 entries (sourced 32, estimate 93, derived 3, fitted 3); estimate share 71.0 % of valued, derived 2.3 %.
- Sensitivity tables (sim/params/sensitivity/, never a baseline): sensitivity/magneto_B_bothsides.json: 88 of 88 sources resolve.
- World layout values (information only, not part of the score): 1218 numbers in world/layout/*.json, estimate share 47.0 % (per file in the diagnostics section).

### Leakage scan: PASS (0 hit(s) in 192 files; 5 allowlisted hits)

Scanned: sim/, ui/, world/, assets/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 38 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, 1 entry.


Allowlisted hits (reviewed, not failing):

| File | Line | Pattern | Entry | Reason |
|---|---|---|---|---|
| assets/char/char.worker.anim.json | 964 | `1212` | 0 | Start row of a clip inside the animation texture atlas (an index produced by the bake script from clip lengths), reviewed by the chief architect on 2026-12-09. Not a production figure. |
| assets/char/char.worker.anim.json | 1352 | `1212` | 0 | Start row of a clip inside the animation texture atlas (an index produced by the bake script from clip lengths), reviewed by the chief architect on 2026-12-09. Not a production figure. |
| assets/char/char.worker.anim.json | 1740 | `1212` | 0 | Start row of a clip inside the animation texture atlas (an index produced by the bake script from clip lengths), reviewed by the chief architect on 2026-12-09. Not a production figure. |
| assets/char/char.worker.anim.json | 2128 | `1212` | 0 | Start row of a clip inside the animation texture atlas (an index produced by the bake script from clip lengths), reviewed by the chief architect on 2026-12-09. Not a production figure. |
| assets/char/char.worker.anim.json | 2516 | `1212` | 0 | Start row of a clip inside the animation texture atlas (an index produced by the bake script from clip lengths), reviewed by the chief architect on 2026-12-09. Not a production figure. |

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
| anim_map.json | 54 | 0 | 0 | 54 | 0.0 % |
| magneto_A.json | 309 | 178 | 131 | 0 | 57.6 % |
| magneto_B.json | 208 | 160 | 48 | 0 | 76.9 % |
| magneto_B_early.json | 236 | 188 | 48 | 0 | 79.7 % |
| magneto_stages.json | 0 | 0 | 0 | 0 | n/a |
| plant.json | 411 | 46 | 361 | 4 | 11.2 % |
| **all** | 1218 | 572 | 588 | 58 | 47.0 % |

## Failures in plain words

- Check 4 (Lifelike visuals): not run: no docs/qa/round-04.visual.json (critic rubric and blind test not done; no 3D world yet).
- Check 5 (Interaction): ui/ exists but the Playwright suite is not wired into the scorer yet.
- Check 6 (Performance): not built: no 3D client and no perf run output.

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus, high effort) on 2026-12-09. I did not edit the generated content above. I built none of the scored work. I did not read `eval_private/` or any holdout file. I ran `npm run score -- --round` once at `6c1d075`. It exited 0 in 80.9 s; no timeout and no re-run. Other agents were using the CPU: load average was 10 to 20 during the scorer run and rose to 140 during the render runs.

### C1. Rounds 02, 03 and 04 side by side, as measured

Round 04 is the one-sided baseline of D010 (b). Its inputs are the CAL-04 inputs: the round-04 means equal the CAL-04 table to the unit (1487.10, 1044.20, 1172.10). The both-sides sensitivity gives exactly the round-03 State B result (1106.00 / 6.08 / 26.04), so the sensitivity table reproduces the D009 baseline.

| Target | R02 sim | R03 sim | R04 sim | R02 score | R03 score | R04 score | R03 -> R04 |
|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift (1188) | 1484.60 | 1487.10 | 1487.10 | 62.6 | 62.1 | 62.1 | 0 |
| magneto.A.labour_min_per_unit (13.17) | 10.55 | 10.53 | 10.53 | 75.2 | 74.9 | 74.9 | 0 |
| magneto.A.interval_s (27.27) | 21.82 | 21.79 | 21.79 | 75.1 | 74.7 | 74.7 | 0 |
| magneto.B.throughput_per_shift (1335) | 882.60 | 1106.00 | 1044.20 | 40.3 | 82.1 | 70.5 | **-11.6** |
| magneto.B.labour_min_per_unit (5.03) | 7.61 | 6.08 | 6.44 | 0.0 | 73.0 | 55.1 | **-17.9** |
| magneto.B.interval_s (21.57) | 32.63 | 26.04 | 27.58 | 0.0 | 73.2 | 55.3 | **-17.9** |
| magneto.B_early.throughput_per_shift (1175) | 984.70 | 1173.00 | 1172.10 | 84.5 | 100.0 | 100.0 | 0 |
| magneto.B_early.labour_min_per_unit (7.35) | 8.77 | 7.37 | 7.37 | 76.5 | 100.0 | 100.0 | 0 |
| magneto.B_early.interval_s (24.51) | 29.25 | 24.55 | 24.57 | 76.7 | 100.0 | 100.0 | 0 |

| Check | R02 | R03 | R04 | R03 -> R04 |
|---|---|---|---|---|
| 1 Historical fit (average / minimum) | 54.5 / 0.0 FAIL | 82.2 / 62.1 PASS | 77.0 / 55.1 PASS | **-5.2 / -7.0** |
| 2 Holdout | judge only | judge only | judge only | - |
| 3 Causal plausibility | 85.7 FAIL | 100 PASS | 100 PASS | 0 (parity now 8 of 8 checkpoints, was 6) |
| 4 Visuals | 0 | 0 | 0 (not run) | 0 |
| 5 Interaction | 0 | 0 | 0 ("ui/ exists, suite not wired") | 0 |
| 6 Performance | 0 | 0 | 0 (not wired) | 0 |
| 7 Sourcing | 100 (415/415) | 100 (420/420) | 100 (510/510) | 0 |
| Estimate share, entries used by scenarios | 70.5 % | 70.5 % | 71.0 % | **+0.5 pt** (worse) |
| Leakage scan | 0 hits / 38 files | 0 hits / 61 files | 0 hits / 192 files, 5 allowlisted | 0 |
| Overall (builders) | 40.0 | 47.0 | 46.2 | **-0.8** |

**What got worse (measured):**
- State B: all three scores fell (-11.6, -17.9, -17.9).
- State B: chain stopped 5.7 % -> 11.0 % of the shift; line stops 398 -> 628; lead time 17.37 -> 18.42 min.
- March 1914 (B_early): line stops 0 -> 12.1 and follow events 8 -> 269. It now has a small seed spread (SD 1.10, was 0).
- The estimate share of the inputs the scenarios use rose from 70.5 % to 71.0 %.
- The overall fell from 47.0 to 46.2.

**What did not change:**
- State A is identical to round 03 (D010 does not touch it).
- State A still over-produces by 25.2 %.

All of this was expected under D010 (b), and it is the honest number.

### C2. Does check 1 still pass, and how robust is that?

**By the thresholds it passes:** average 77.0 >= 70 and minimum 55.1 >= 40. The pass is fragile in three ways:

1. **CAL-04 sits on all three bounds again:** pace 0.75 (lower), spread 0.5 (upper), allowance 0 (lower). The pace profile is still falling at the bound (22.96 at 0.75, 23.79 at 0.80), so the unconstrained optimum lies faster than 1.33 x MTM normal, as in CAL-02 and CAL-03. Not converged. D008 (a) and D010 (d) apply: nothing may be carried to the chassis line.
2. **The pass depends on the bound.** My arithmetic below applies the check-1 formula to the CAL-04 coarse-grid throughputs (seeds 1 to 3; spread 0.5, allowance 0). Labour and interval are derived from throughput with the crew fixed, as CAL-04's own note says. This is not a 10-seed scorer run.

   | pace | average | minimum | verdict |
   |---|---|---|---|
   | 0.75 (fitted) | 77.0 | 55.5 | pass |
   | 0.80 | 76.2 | 34.8 | **fail** (B labour and interval below 40) |
   | 0.85 | 74.4 | 13.0 | fail |
   | 0.90 | 65.6 | 0 | fail |
   | 1.00 (neutral) | 54.2 | 0 | fail (round-03 inputs gave 60.6 here) |

   One grid step away from the bound, check 1 fails. The margin on the minimum is 15.1 points, and it sits on State B labour, the KPI most sensitive to pace.
3. **The pass depends on the March 1914 line, which the chain sets.** B_early gives 1172.1 against a chain cap of 480 x 44 / 18 = 1173.3 per 8 h, and the target is 1175. Its three 100s still test the estimated 18-in pitch, not work content or worker parameters (CAL-04 elasticity to spread 0.00). The six informative KPIs (A and B) average **65.4**, below the 70 threshold. Without the cap coincidence, check 1 would fail on its average.

The detector now names B_early's bottleneck s07 (s12 in round 03). The line is still effectively chain-capped (chain stopped 0.1 %). Round-03 N6.2 is not fixed: nothing tests whether relieving the named bottleneck raises throughput.

**Verdict on check 1:** PASS by the rule. It is weaker than round 03, and it is a pass at a bound value on a calibration that has not converged. I would record it with these caveats in the gate D-entry, as round 03 N7 asked. Do not widen the pace bound: the optimum lies outside it, so widening would raise the score, and that would be tuning to the target (guardrail 1).

### C3. What the both-sides sensitivity shows

Both sides (D009 d) against the one-sided baseline:
- **Work content:** State B 380.0 s against 407.8 s (-6.8 %). Every one-sided station is 0.9 to 4.0 s longer. B_early 386.9 s against 416.7 s.
- **Output and labour:** State B 1106.0 against 1044.2 per 8 h (+5.9 %); labour 6.08 against 6.44 min; interval 26.04 against 27.58 s.
- **Deviation from target:** 17.2 / 20.8 / 20.7 % against 21.8 / 27.9 / 27.9 %. Scored, both sides would give check 1 = 82.2 / 62.1 (the round-03 figure), against 77.0 / 55.1.
- **Lead time and WIP:** lead time 17.37 against 18.42 min. WIP does not move (about 40.1 against 40.1): the chain fixes it.
- **Even with both sides, State B misses by about 17 to 21 %.** The 1,335 figure stays unreachable at an 18-in pitch (cap 1,173). The sides question moves State B by about 6 %. The pitch and the 1914 run-down tool remain the inputs with the most leverage. Per D010 (c), nobody should chase them without the S106 photographs and the protocol committed beforehand.
- B_early is not shown as a sensitivity row, but the sensitivity table changes its station times too. The round file lists "... 18 more" changed entries. Because B_early is chain-capped, I expect little output effect. I did not run it separately.

### C4. Leakage: the one allowlisted entry and the binary glTF ruling

**Allowlist entry (`assets/char/char.worker.anim.json`, `"row": 1212`).** I checked it against the file.
- `fasten.lockwire.h35` starts at row 1212 = 1181 (start of `fasten.wrench.h35`) + 31 (its frame count). The atlas is contiguous (1141 + 40 = 1181, 1212 + 37 = 1249), so the number is an atlas offset produced from clip lengths. It is not an output figure.
- The match is narrow. The line pattern is anchored (`^\s*"row": 1212,?\s*$`), limited to one file and one value, and covers 5 hits (the same clip in 5 body variants).
- It fails safe: if the clip lengths change, the entry goes stale and fails the scan.
- **It does not weaken guardrail 1.** Two remarks:
  - the clip it covers (`fasten.lockwire`) animates an operation D009 (a) removed; `magneto_stages.json` lists the matching lockwired stages as unused;
  - the sim reads nothing under `assets/` or `world/` (grep of `sim/src` and `sim/worker`: no reference).

**Binary glTF scope (`glbContentText`, strings and `extras` only).** I measured what the ruling excludes. A scratch script scanned every numeric value in the JSON chunks of all 78 `.glb` files with the same patterns and boundaries. It found **33 numeric hits in 7 groups, all structural**:
- `1212` as accessor `count` (17, flywheel part files);
- `1175` as two bufferView `byteLength` (meshopt);
- `1188` and `1212` as quantised accessor `min` (trough);
- `748` as bufferView, sampler and attribute indices (6 + 5 + 1).

None is an authored figure. The ruling removes false positives without hiding a real one. **It does not weaken guardrail 1 for the simulation,** because no sim input comes from a `.glb`. Residual gaps, low priority:
- authored numbers in node `translation`/`scale`, material factors or non-`extras` extension objects are not scanned;
- `.gltf` is scanned as full text while `.glb` is not (asymmetric; there are 0 `.gltf` files today);
- the binary chunk is not scanned.

Suggested closure: fail the scan on any extension in a `.glb` other than the known structural ones (`EXT_meshopt_compression`, `KHR_mesh_quantization` and the like), so authored data can only live in strings or `extras`.

### C5. Checks 5 and 6: `check:ui` and `check:perf` as they are

**`npm run check:ui`** (exit 1, 35 s, headless Chrome 158, WebGPU): **11 of 13 capabilities pass.**
- C4f (add and remove a conveyor segment) fails, as expected: `addSegment: unknown transport undefined`; `removeSegment: unknown segment "magneto.B.line.seg1"`. The UI predates sim API v0.4; a fix is in progress elsewhere.
- **C3 also fails, and this is not the segment problem: "real click on a man selects a worker: no worker selected by clicking".** A real click on a station works. The worker inspector works when the worker is picked through the API, not by the click.
- Console errors 0, page errors 0, frames over 100 ms 0 of 2056, max frame 63.5 ms.
- Weakness in the suite: C4d (buffer size) and C4e (parts delivery) assert only that the state hash diverges. They do not assert that the KPI panel reflects the change within 2 simulated minutes, which is what the checklist requires. C4a to C4c do assert it.

**`npm run check:perf`** (exit 0, `pass: false`, 119 s). Load average was 10 at the start and **73.7** at the end, so the frame-time tails were measured on a contended machine.

| Run | Median fps | 1 % low fps | Max frame ms | Draw calls | Triangles |
|---|---|---|---|---|---|
| WebGPU high, 60x (the desktop figure) | 59.9 | **13.6** | 116.8 | 286 | 3.12 M |
| WebGPU medium | 59.2 | 7.2 | 352.9 | 281 | 3.10 M |
| WebGPU low | 59.9 | 19.1 | 107.2 | 132 | 0.74 M |
| WebGL2 medium | 58.8 | 8.1 | 327.5 | 274 | 3.10 M |
| WebGPU high, 1000x | 15.9 | 3.9 | 278.1 | 287 | 3.11 M |

Load: ready 496 ms and world built 709 ms unthrottled; ready 420 ms and world built 903 ms at 50 Mbit/s. Bundle 6.15 MB.

Findings:
1. The desktop budget fails on the 1 % low (13.6 against 45). Because of the machine load I cannot say whether that is the app or the contention. A run on an idle machine is needed.
2. Medium tier is not cheaper than high (3.10 M against 3.12 M triangles) and had worse tails.
3. The 1000x run drops to 15.9 fps median.
4. **The throttled load figure is implausible as reported.** At 50 Mbit/s, 6.15 MB needs at least 0.98 s of transfer, yet "world built" is at 903 ms. Either not all of `bundleBytes` is fetched before "world built", or the throttle is not effective. Unverified either way.
5. The pass rule uses 98 % of 60 fps (58.8). This is a 2 % relaxation of the frozen budget. Headless rAF also caps at 60, so headroom cannot be shown. Record it as a lead decision or use 60.
6. The script's note still says "uncompressed mach/part/prop glb", although commit `05a7a1b` packed them. The note is stale.
7. No phone measurement exists.

**Scorer wiring (finding against the scorer, not a weakening yet).** Check 6 reads `docs/qa/round-NN.perf.json` and trusts its self-declared `score` and `pass`. Check 5 is not wired at all. Once wired, the scorer should compute both scores from the raw measurements against the checklist budgets, and never accept a declared pass. A hand-written perf file could otherwise pass check 6. Check 4's `visual.json` is critic-written by design, but the scorer should still validate it: per-photo rubric, fool rate, thresholds computed.

### C6. Preliminary visual note (not the formal check-4 round)

Renders are in `renders/round-04/`: `R001_A`, `R108_A`, `R003_B`, `R004_B` and `R006_B` at t = 1800 s in photo1914 mode, each with its `.json` sidecar. There is also one colour render of R001. Unlabeled grey pairs in random order are in `renders/round-04/pairs/`.

**Render-path defect (frontend, blocks any trustworthy check-4 round).** The matched camera is sometimes silently replaced by the default pose (164.688, 3.0, -41.977 m: `world.defaultPose()`, eye height 3.0 m). The sidecar still says `mode: matched, matchedId: R0xx`, and `--repeat` reports "identical" because both repeats are wrong in the same way.
- **Measured:** R003 wrong in 8 of 8 invocations, R006 in 8 of 8, R108 in 3 of 5. R001 was right in 2 of 2 and R004 in 1 of 1.
- **Likely cause** (by reading, not by debugging): `ui/src/main.tsx` lines 55-62 teleport to the default pose in the `setGeometry(...).then()` of the first load. When the geometry finishes after line 206 has applied `url.matched`, that teleport wins. Heavy CPU load makes this more likely.
- **Workaround used for the final R003 and R006 images:** `--camera R0xx --pose <pose computed from the camera file with the same formula as world/src/cameras.ts>`. Both sidecars show the exact camera-file pose; the matched hfov is kept.
- R001, R004 and R108 were rendered by `--camera` alone, and their sidecar poses equal the camera files (checked to within 5 cm).
- **Not a tool fault:** my first batch loop failed on 4 of 5 cameras. That was my own zsh word-splitting error, which passed "R108 A" as one argument.

**Preliminary rubric** (checklist 4a, 1 to 5; workers are capsule proxies and materials are placeholders, so low scores are expected):

| Pair | Geometry and proportions | Materials and wear | Lighting and atmosphere | People | Props and clutter | Period correctness | Mean |
|---|---|---|---|---|---|---|---|
| R001 (NARA 1913) | 2 | 1 | 2 | 1 | 2 | 3 | 1.83 |
| R108 (S001 p.19) | 3 | 1 | 2 | 1 | 2 | 3 | 2.00 |
| R003 (S001 p.110 upper) | 2 | 1 | 1 | 1 | 1 | 3 | 1.50 |
| R004 (S001 p.110 lower) | 2 | 1 | 1 | 1 | 2 | 3 | 1.67 |
| R006 (S001 p.285, roof only) | 1 | 1 | 2 | 1 | 1 | 3 | 1.50 |
| **Mean** | 2.0 | 1.0 | 1.6 | 1.0 | 1.6 | 3.0 | **1.70** (pass needs 3.5) |

Reasons, briefly:
- **R001:**
  - The layout is now right: bins on the camera side, men behind the rail, line receding to the right, shafting and pendant lamps overhead.
  - The men are upright capsules with sphere heads, with no caps, arms or stoop. Their heads sit well above the rail, where the photo's men bend over it.
  - The floor is flat beige; the photo has worn wooden planks.
  - Belting is sparse; the photo has a dense belt-and-pulley canopy.
  - The second line with men at the left of the photo is an empty bench.
  - The image is high-key and low-contrast, against a high-contrast plate with haze in depth.
- **R108:** the sawtooth glazing and the line diagonal match the photo's composition best. Everything else is as in R001; the halftone is far darker.
- **R003:**
  - The gray-iron stands match the caption.
  - The photo is very dark and low-key, with men in aprons on the near side in profile and men facing the camera across the line. The render has all men on the far side, which is the one-sided baseline (D010 b).
  - This view cannot match people placement under the baseline. I record that as a fact, not as evidence for either side.
  - Also, the `R003.json` notes still say "workers on the south side (magneto_B stations side S)". Layout commit `6c1d075` put the men north. One of the two is stale.
- **R004:**
  - The chain-drive end, the near columns and the racks on the right are present.
  - The photo's racks are stacked high with finished assemblies. The render's racks are empty at t = 30 min, although units have been leaving the line (lead time about 18 min). Either the view does not draw finished units or they vanish at exit; I did not trace which.
- **R006:** the overhead in the render is an opaque ceiling with vertical clerestory bands. The photo shows glazed, sloping roof surfaces with dense framing, plus the chain elevator and chutes, which are not modelled. The camera position is itself unsourced (conflict C1 in `plant.json`), so this pair says little.
- **Period correctness 3 everywhere:** nothing obviously anachronistic, but nothing yet shows period detail. Photo mode tints sepia, while the NARA print and the S001 halftones are neutral grey.

**Blind "which is real" (checklist 4b).** Order was randomised by a fair coin: R001 render left, R003 photo left, R004 render left, R006 photo left, R108 render left. **This test was not blind:** I rendered the images myself and had seen the photographs. I named the real one correctly in 5 of 5 pairs, at 99 % confidence or more. **Fool rate 0 %** (pass needs 10 %). It would be 0 % for any viewer: the capsule people alone give it away. A genuinely blind run needs a viewer who has not seen either image.

**Free-camera tour (4c): not run.** The caller scoped this as a preliminary note. The render CLI has no waypoint list, and `--pose` ignores its sixth (hfov) field.

**Biggest visual gaps, ranked:**
1. People: capsules against stooped, capped and aproned men at work. Worth the most points in every pair.
2. Tone and lighting: flat high-key interior against low-key, high-contrast plates. The photo mode needs a tone curve per reference type (NARA plate against S001 halftone, with screen texture) and should not tint sepia.
3. Materials and wear: wooden plank floor, oil, grime, worn paint; currently flat colours.
4. Overhead density: belts dropping to the line, more lineshaft and pulleys, haze in depth.
5. Clutter: finished-unit racks filled from the sim, tools in hands and hanging, the second line in R001 populated.
6. Geometry checks still open: worker height against rail height, flywheel size in frame against R001 (unmeasured), R006 roof type, R003 people side.

### C7. Other findings

1. **Guardrail 2 (world, information only):** `world/layout/anim_map.json` has 54 numbers with no attribution, 0 % estimate and 0 % sourced (diagnostics table). These are not sim inputs, but they are unsourced values in the shipped world.
2. **Dead assets in the bundle:** `part.flywheel.lockwired08/16`, `prop.tool.pliers` and `prop.tool.gauge_clamp` are declared unused (`magneto_stages.json`) but are built into `dist/ui` and fetched. This is minor for the load budget.
3. Round-03 items carried forward and not done:
   - the causal arm of the bottleneck subtest (N6.2, N9 sim 3);
   - the neutral-pace information row (N9 sim 5);
   - WebKit parity (N9 sim 6);
   - State A WIP 45.9 against a rail that holds about 40 (N6.3).
4. Round-03 items done:
   - "160 in excess" and "35 to 40" are now leakage patterns;
   - both trimmed phrases are gone (the scan passes with them);
   - the both-sides sensitivity is reported every round;
   - `addSegment`/`removeSegment` exist in the sim (check 5 now fails on the UI side).
5. No target leakage found in the D010 parameter diff (`sim/params`, `sim/scenarios`, `worker_performance.json` since `cc2b629`), beyond what the scanner covers. The B_early regrouping follows the D007 (a) minimax rule with a stated tie rule, written into the entry before any run. The State B grouping is unchanged because it already attains the one-sided minimum.

### C8. Slice-1 gate verdict per check

| Check | Verdict | Basis |
|---|---|---|
| 1 Historical fit | **PASS (fragile)** | 77.0 / 55.1. Passes only at the lower pace bound (fails at 0.80) and only with the chain-capped March 1914 scores; informative KPIs average 65.4 |
| 2 Holdout | n/a for slice 1 | judge only, slice-2 gate |
| 3 Causal plausibility | **PASS** | all subtests 100; the bottleneck test lacks the causal arm (open since round 03) |
| 4 Lifelike visuals | **FAIL** | scorer 0 (not run). Preliminary rubric 1.70 against 3.5; fool rate 0 % against 10 %; tour not run; matched-camera render path unreliable |
| 5 Interaction | **FAIL** | scorer 0 (not wired). `check:ui` 11/13: segments (API v0.4) and clicking a worker |
| 6 Performance | **FAIL** | scorer 0 (not wired). `check:perf` pass false: 1 % low 13.6 fps against 45 on a loaded machine; throttled load unverified; no phone run |
| 7 Sourcing | **PASS** | 510/510; estimate share 71.0 % |

**Slice 1 does not pass its gate.** Checks 4, 5 and 6 fail.

### C9. Highest-value fixes per role (ranked)

**Frontend**
1. Fix the matched-camera race: skip or precede the first-load default teleport when `url.matched` is set. Make `render.ts` fail when the final pose differs from the camera file.
2. Make a real click on a worker select him (C3).
3. Segment commands on sim API v0.4 (C4f; in progress).
4. In `check:ui`, make C4d and C4e assert the KPI panel change within 2 simulated minutes.
5. In `check:perf`:
   - run on an idle machine;
   - log the bytes transferred before "world built" so the throttle can be checked;
   - use the 60 fps budget, or get a lead D-entry for the 98 % rule;
   - fix the stale note;
   - make the medium tier actually cheaper;
   - add a phone run.
6. Add waypoint support (10 tour poses with hfov) to the render CLI for check 4c.

**Sim engineer / scorer owner**
1. Wire check 5 (run `check:ui`) and check 6 (raw perf JSON). The scorer must compute the scores against the checklist budgets itself, never trust a declared `pass`. Validate the check-4 `visual.json` schema and compute pass from the rubric and fool rate.
2. Causal arm for the bottleneck subtest: relieving the named bottleneck must raise throughput, otherwise the transport is the bottleneck.
3. Information row: check 1 at neutral pace, every round.
4. WebKit parity.
5. Leakage: fail on unknown `.glb` extensions (C4).

**Historian**
1. Keep the S106 protocol commit-before-open discipline. Pitch, sides and carriers decide State B and B_early more than anything else.
2. Evidence for the 1913 run-down tool (brace or geared driver), which alone sets State A's rate.
3. Flywheel OD (pitch).
4. Settle which side the 1913 men worked from on evidence, and reconcile `R003.json` with the layout.
5. Source or mark as estimate the 54 numbers in `anim_map.json` (with the crowd builder).

**Crowd builder**
1. Replace the capsules: period caps, aprons, waistcoats, sleeves; stooped work posture over a waist-high rail; hands at the flywheel.
2. Check figure height and head height against the rail.
3. Attribute the `anim_map.json` numbers.

**Lighting and materials**
1. Tone: low-key, high-contrast interiors; photo1914 mode with a separate curve for plates and halftones (screen and blur), neutral grey rather than sepia.
2. Floor planks, oil and wear; grime on machines and columns.
3. Haze and light shafts in depth.

**Environment builder**
1. Belt-and-pulley canopy density over the line (R001).
2. R006 roof: check the overhead glazing type once the camera position has a source.
3. Tarpaulins: weight and soiling.

**Machinery and props**
1. Fill the finished-unit racks from the sim (R004).
2. Populate R001's second line.
3. Tools in hands and hanging drivers (R003).
4. Check flywheel diameter in frame against R001.

### C10. What I did not finish or could not verify

- The neutral-pace and pace-0.80 check-1 figures are my arithmetic on CAL-04's 3-seed grid, not 10-seed scorer runs.
- I did not run B_early under the both-sides table.
- I did not debug the camera race; the cause is my reading of the code.
- I did not trace why the R004 racks are empty.
- The perf tails were measured under heavy load from other agents. I did not re-run `check:perf` on an idle machine.
- The blind test was not blind (see C6). The 10-waypoint tour was not run. I wrote no `round-04.visual.json`, so check 4 stays at 0 in this round.
- I did not measure flywheel scale or worker height in the renders; those remarks are visual impressions.
