# QA round 02: scorer output

- Commit: `9b5ec669e63b1ea27e4d336ca9aad8bd05420704`
- Date: 2026-12-08T22:06:06.783Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score` (scorer v0.1). This file is generated; the QA critic adds notes in a separate section or file.

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 54.5 | FAIL | 2 failure line(s), see below |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 85.7 | FAIL | 3 failure line(s), see below |
| 4 | Lifelike visuals | 0.0 | FAIL | not run: no docs/qa/round-02.visual.json (critic rubric and blind test not done; no 3D world yet) |
| 5 | Interaction | 0.0 | FAIL | not built: no ui/ directory |
| 6 | Performance | 0.0 | FAIL | not built: no 3D client and no perf run output |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **40.0** | | |
| | Leakage scan (part of check 7) | 0 hit(s) | PASS | |

## Check 1: historical fit

Average 54.5, minimum 0.0. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.

| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |
|---|---|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 units per 9-h shift | 1484.60 | 1476.00..1492.00 | 5.87 | 25.0 % | 62.6 |  |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 min | 10.55 | 10.50..10.61 | 0.04 | 19.9 % | 75.2 |  |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 s | 21.82 | 21.72..21.95 | 0.09 | 20.0 % | 75.1 |  |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 units per 8-h shift | 882.60 | 874.00..892.00 | 5.95 | 33.9 % | 40.3 |  |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 min | 7.61 | 7.53..7.69 | 0.05 | 51.4 % | 0.0 |  |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 s | 32.63 | 32.29..32.95 | 0.22 | 51.3 % | 0.0 |  |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 units per 8-h shift | 984.70 | 974.00..991.00 | 5.06 | 16.2 % | 84.5 |  |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 min | 8.77 | 8.72..8.87 | 0.05 | 19.4 % | 76.5 |  |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 s | 29.25 | 29.06..29.57 | 0.15 | 19.3 % | 76.7 |  |

**magneto_A** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 13.49 min, p90 14.35 min, WIP 37.08, workers assigned 29, bottleneck magneto.A.st08.

**magneto_B** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 21.80 min, p90 22.65 min, WIP 40.12, workers assigned 14, bottleneck magneto.B.s07.

**magneto_B_early** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 19.55 min, p90 20.34 min, WIP 40.12, workers assigned 18, bottleneck magneto.B_early.s18.

Where the paid time goes in the measured shift (share of assigned worker-time over all stations, mean over seeds; reported, not scored):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1484.6 | 75.5 % | 9.3 % | 15.2 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st08 |
| magneto_B | 882.6 | 82.8 % | 0.0 % | 17.2 % | 0.0 % | 0.0 % | 800.0 | 24.8 % | 1549.1 | magneto.B.s07 |
| magneto_B_early | 984.7 | 72.7 % | 0.0 % | 27.3 % | 0.0 % | 0.0 % | 687.8 | 16.1 % | 1218.3 | magneto.B_early.s18 |

## Check 2: holdout prediction

judge only: chassis targets live outside the builders' reach (D003); not run by builders

## Check 3: causal plausibility

| Scenario | bottleneck | little | conservation | monotonicity_worker | monotonicity_supply | determinism_node | determinism_browser |
|---|---|---|---|---|---|---|---|
| magneto_A | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| magneto_B | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| magneto_B_early | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| **mean** | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |

Pass rule: every subtest >= 90 in every scenario. Little's law is tested over a window of 10 measured shifts after the warm-up (edge bias about lead time / window). Browser parity scores 0 until the Web Worker host exists.

Failures:

- magneto_A determinism_browser: browser parity: Web Worker host not built yet
- magneto_B determinism_browser: browser parity: Web Worker host not built yet
- magneto_B_early determinism_browser: browser parity: Web Worker host not built yet

## Check 4: Lifelike visuals

not run: no docs/qa/round-02.visual.json (critic rubric and blind test not done; no 3D world yet)

## Check 5: Interaction

not built: no ui/ directory

## Check 6: Performance

not built: no 3D client and no perf run output

## Check 7: sourcing

Items passing: 415 of 415 (score 100.0; pass only at 100 %).
- Parameter references in scenarios: 146 of 146 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 268 of 268 name a source id that resolves in docs/sources.md (55 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 340 entries (sourced 132, gap 72, derived 5, estimate 128, fitted 3); estimate share 47.8 % of valued entries, derived 1.9 %.
- Used by scenarios: 129 entries (sourced 32, estimate 91, derived 3, fitted 3); estimate share 70.5 % of valued, derived 2.3 %.

### Leakage scan: PASS (0 hit(s) in 38 files)

Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 36 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json).

Fitted values (D007 d): `worker.both.pace.factor` = 0.75 (CAL-02, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.variability.spread` = 0.5 (CAL-02, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.allowance.share` = 0 (CAL-02, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d).

## Failures in plain words

- Check 1: magneto.B.labour_min_per_unit: sim 7.61 vs target 5.03 min (score 0)
- Check 1: magneto.B.interval_s: sim 32.63 vs target 21.57 s (score 0)
- Check 3: magneto_A determinism_browser: browser parity: Web Worker host not built yet
- Check 3: magneto_B determinism_browser: browser parity: Web Worker host not built yet
- Check 3: magneto_B_early determinism_browser: browser parity: Web Worker host not built yet
- Check 4 (Lifelike visuals): not run: no docs/qa/round-02.visual.json (critic rubric and blind test not done; no 3D world yet).
- Check 5 (Interaction): not built: no ui/ directory.
- Check 6 (Performance): not built: no 3D client and no perf run output.
