# QA round 01: scorer output

- Commit: `62ab8dc6126b5e7e0ef266ed3a180dcd8c6396eb`
- Date: 2026-12-08T21:39:56.530Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score` (scorer v0.1). This file is generated; the QA critic adds notes in a separate section or file.

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 0.0 | FAIL | 3 failure line(s), see below |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 0.0 | FAIL | 3 failure line(s), see below |
| 4 | Lifelike visuals | 0.0 | FAIL | not run: no docs/qa/round-01.visual.json (critic rubric and blind test not done; no 3D world yet) |
| 5 | Interaction | 0.0 | FAIL | not built: no ui/ directory |
| 6 | Performance | 0.0 | FAIL | not built: no 3D client and no perf run output |
| 7 | Sourcing | 73.8 | FAIL | 1 failure line(s), see below |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **12.3** | | |
| | Leakage scan (part of check 7) | 3 hit(s) | FAIL | |

## Check 1: historical fit

Average 0.0, minimum 0.0. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.

| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |
|---|---|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 units per 9-h shift | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 min | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 s | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 units per 8-h shift | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 min | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 s | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 units per 8-h shift | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 min | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 s | n/a | n/a..n/a | n/a | n/a | 0.0 | scenario does not load |

**magneto_A does not load.** Exact reasons (37):

- workerPerformance.pace: parameter "worker.both.pace.factor" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- workerPerformance.spread: parameter "worker.both.variability.spread" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- workerPerformance.allowance: parameter "worker.both.allowance.share" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- buffers[0].capacity: unknown parameter id "magneto.A.flywheel_stock.capacity" (not in magneto_A.json, worker_performance.json)
- buffers[0].initial: unknown parameter id "magneto.A.flywheel_stock.initial" (not in magneto_A.json, worker_performance.json)
- buffers[1].capacity: unknown parameter id "magneto.A.slide.wip_between_stations" (not in magneto_A.json, worker_performance.json) [referenced in 28 places]
- stations[0] operation magneto.op01: parameter "magneto.op01.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[1] operation magneto.op02: parameter "magneto.op02.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[2] operation magneto.op03: parameter "magneto.op03.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[3] operation magneto.op04: parameter "magneto.op04.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[4] operation magneto.op05: parameter "magneto.op05.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[5] operation magneto.op06: parameter "magneto.op06.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[6] operation magneto.op07: parameter "magneto.op07.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[7] operation magneto.op08: parameter "magneto.op08.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[8] operation magneto.op09: parameter "magneto.op09.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[9] operation magneto.op10: parameter "magneto.op10.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[10] operation magneto.op11: parameter "magneto.op11.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[11] operation magneto.op12: parameter "magneto.op12.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[12] operation magneto.op13: parameter "magneto.op13.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[13] operation magneto.op14: parameter "magneto.op14.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[14] operation magneto.op15: parameter "magneto.op15.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[15] operation magneto.op16: parameter "magneto.op16.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[16] operation magneto.op17: parameter "magneto.op17.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[17] operation magneto.op18: parameter "magneto.op18.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[18] operation magneto.op19: parameter "magneto.op19.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[19] operation magneto.op20: parameter "magneto.op20.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[20] operation magneto.op21: parameter "magneto.op21.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[21] operation magneto.op22: parameter "magneto.op22.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[22] operation magneto.op23: parameter "magneto.op23.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[23] operation magneto.op24: parameter "magneto.op24.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[24] operation magneto.op25: parameter "magneto.op25.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[25] operation magneto.op26: parameter "magneto.op26.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[26] operation magneto.op27: parameter "magneto.op27.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[27] operation magneto.op28: parameter "magneto.op28.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- stations[28] operation magneto.op29: parameter "magneto.op29.time_s" is kind "gap" in magneto_A.json (no sourced or estimated value yet)
- supply[0].interval: unknown parameter id "magneto.A.flywheel_supply.interval" (not in magneto_A.json, worker_performance.json)
- supply[0].batch: unknown parameter id "magneto.A.flywheel_supply.batch" (not in magneto_A.json, worker_performance.json)

**magneto_B does not load.** Exact reasons (13):

- workerPerformance.pace: parameter "worker.both.pace.factor" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- workerPerformance.spread: parameter "worker.both.variability.spread" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- workerPerformance.allowance: parameter "worker.both.allowance.share" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- buffers[0].capacity: unknown parameter id "magneto.B.flywheel_stock.capacity" (not in magneto_B.json, worker_performance.json)
- buffers[0].initial: unknown parameter id "magneto.B.flywheel_stock.initial" (not in magneto_B.json, worker_performance.json)
- transport[0].pitch: unknown parameter id "magneto.B.flywheel.pitch" (not in magneto_B.json, worker_performance.json)
- transport[0].length: unknown parameter id "magneto.B.line.length" (not in magneto_B.json, worker_performance.json)
- transport[0].incompletePolicy: "pending": a decision is needed (what happens when work is not finished when the unit leaves the zone)
- stations[0] operation magneto.B.op_all: parameter "magneto.B.op_all.time_s" is kind "gap" in magneto_B.json (no sourced or estimated value yet)
- stations[0].position.at: unknown parameter id "magneto.B.st_all.zone_start" (not in magneto_B.json, worker_performance.json)
- stations[0].position.zone: unknown parameter id "magneto.B.st_all.zone_length" (not in magneto_B.json, worker_performance.json)
- supply[0].interval: unknown parameter id "magneto.B.flywheel_supply.interval" (not in magneto_B.json, worker_performance.json)
- supply[0].batch: unknown parameter id "magneto.B.flywheel_supply.batch" (not in magneto_B.json, worker_performance.json)

**magneto_B_early does not load.** Exact reasons (14):

- workerPerformance.pace: parameter "worker.both.pace.factor" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- workerPerformance.spread: parameter "worker.both.variability.spread" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- workerPerformance.allowance: parameter "worker.both.allowance.share" is kind "gap" in worker_performance.json (no sourced or estimated value yet)
- buffers[0].capacity: unknown parameter id "magneto.B.flywheel_stock.capacity" (not in magneto_B.json, worker_performance.json)
- buffers[0].initial: unknown parameter id "magneto.B.flywheel_stock.initial" (not in magneto_B.json, worker_performance.json)
- transport[0].speed: unknown parameter id "magneto.B.at_install.conveyor.speed" (not in magneto_B.json, worker_performance.json)
- transport[0].pitch: unknown parameter id "magneto.B.flywheel.pitch" (not in magneto_B.json, worker_performance.json)
- transport[0].length: unknown parameter id "magneto.B.line.length" (not in magneto_B.json, worker_performance.json)
- transport[0].incompletePolicy: "pending": a decision is needed (what happens when work is not finished when the unit leaves the zone)
- stations[0] operation magneto.B.op_all: parameter "magneto.B.op_all.time_s" is kind "gap" in magneto_B.json (no sourced or estimated value yet)
- stations[0].position.at: unknown parameter id "magneto.B.st_all.zone_start" (not in magneto_B.json, worker_performance.json)
- stations[0].position.zone: unknown parameter id "magneto.B.st_all.zone_length" (not in magneto_B.json, worker_performance.json)
- supply[0].interval: unknown parameter id "magneto.B.flywheel_supply.interval" (not in magneto_B.json, worker_performance.json)
- supply[0].batch: unknown parameter id "magneto.B.flywheel_supply.batch" (not in magneto_B.json, worker_performance.json)

## Check 2: holdout prediction

judge only: chassis targets live outside the builders' reach (D003); not run by builders

## Check 3: causal plausibility

| Scenario | bottleneck | little | conservation | monotonicity_worker | monotonicity_supply | determinism_node | determinism_browser |
|---|---|---|---|---|---|---|---|
| magneto_A | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| magneto_B | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| magneto_B_early | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| **mean** | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

Pass rule: every subtest >= 90 in every scenario. Browser parity scores 0 until the Web Worker host exists.

Failures:

- magneto_A: does not load, every subtest scores 0
- magneto_B: does not load, every subtest scores 0
- magneto_B_early: does not load, every subtest scores 0

## Check 4: Lifelike visuals

not run: no docs/qa/round-01.visual.json (critic rubric and blind test not done; no 3D world yet)

## Check 5: Interaction

not built: no ui/ directory

## Check 6: Performance

not built: no 3D client and no perf run output

## Check 7: sourcing

Items passing: 175 of 237 (score 73.8; pass only at 100 %).
- Parameter references in scenarios: 35 of 97 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 139 of 139 name a source id that resolves in docs/sources.md (39 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 244 entries (sourced 131, gap 105, derived 2, estimate 6); estimate share 4.3 % of valued entries, derived 1.4 %.
- Used by scenarios: 67 entries (sourced 34, gap 33); estimate share 0.0 % of valued, derived 0.0 %.

Unresolved parameter references (scenario, id, status):

| Scenario | Parameter id | Status |
|---|---|---|
| magneto_A | `worker.both.pace.factor` | gap |
| magneto_A | `worker.both.variability.spread` | gap |
| magneto_A | `worker.both.allowance.share` | gap |
| magneto_A | `magneto.A.flywheel_stock.capacity` | unknown id (not in any table yet) |
| magneto_A | `magneto.A.flywheel_stock.initial` | unknown id (not in any table yet) |
| magneto_A | `magneto.A.slide.wip_between_stations` | unknown id (not in any table yet) |
| magneto_A | `magneto.A.flywheel_supply.interval` | unknown id (not in any table yet) |
| magneto_A | `magneto.A.flywheel_supply.batch` | unknown id (not in any table yet) |
| magneto_A | `magneto.op01.time_s` | gap |
| magneto_A | `magneto.op02.time_s` | gap |
| magneto_A | `magneto.op03.time_s` | gap |
| magneto_A | `magneto.op04.time_s` | gap |
| magneto_A | `magneto.op05.time_s` | gap |
| magneto_A | `magneto.op06.time_s` | gap |
| magneto_A | `magneto.op07.time_s` | gap |
| magneto_A | `magneto.op08.time_s` | gap |
| magneto_A | `magneto.op09.time_s` | gap |
| magneto_A | `magneto.op10.time_s` | gap |
| magneto_A | `magneto.op11.time_s` | gap |
| magneto_A | `magneto.op12.time_s` | gap |
| magneto_A | `magneto.op13.time_s` | gap |
| magneto_A | `magneto.op14.time_s` | gap |
| magneto_A | `magneto.op15.time_s` | gap |
| magneto_A | `magneto.op16.time_s` | gap |
| magneto_A | `magneto.op17.time_s` | gap |
| magneto_A | `magneto.op18.time_s` | gap |
| magneto_A | `magneto.op19.time_s` | gap |
| magneto_A | `magneto.op20.time_s` | gap |
| magneto_A | `magneto.op21.time_s` | gap |
| magneto_A | `magneto.op22.time_s` | gap |
| magneto_A | `magneto.op23.time_s` | gap |
| magneto_A | `magneto.op24.time_s` | gap |
| magneto_A | `magneto.op25.time_s` | gap |
| magneto_A | `magneto.op26.time_s` | gap |
| magneto_A | `magneto.op27.time_s` | gap |
| magneto_A | `magneto.op28.time_s` | gap |
| magneto_A | `magneto.op29.time_s` | gap |
| magneto_B | `worker.both.pace.factor` | gap |
| magneto_B | `worker.both.variability.spread` | gap |
| magneto_B | `worker.both.allowance.share` | gap |
| magneto_B | `magneto.B.flywheel.pitch` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.line.length` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.st_all.zone_start` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.st_all.zone_length` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.flywheel_stock.capacity` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.flywheel_stock.initial` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.flywheel_supply.interval` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.flywheel_supply.batch` | unknown id (not in any table yet) |
| magneto_B | `magneto.B.op_all.time_s` | gap |
| magneto_B_early | `worker.both.pace.factor` | gap |
| magneto_B_early | `worker.both.variability.spread` | gap |
| magneto_B_early | `worker.both.allowance.share` | gap |
| magneto_B_early | `magneto.B.at_install.conveyor.speed` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.flywheel.pitch` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.line.length` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.st_all.zone_start` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.st_all.zone_length` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.flywheel_stock.capacity` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.flywheel_stock.initial` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.flywheel_supply.interval` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.flywheel_supply.batch` | unknown id (not in any table yet) |
| magneto_B_early | `magneto.B.op_all.time_s` | gap |

### Leakage scan: FAIL (3 hit(s) in 36 files)

Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 36 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json).

| File | Line | Kind | Pattern | Excerpt |
|---|---|---|---|---|
| sim/params/magneto_A.json | 113 | value | `1,188` | "quote": "the 29 men began turning out 132 magneto assemblies per hour, or 1,188 per 9-hour day,", |
| sim/params/magneto_A.json | 113 | text | `1,188` | "quote": "the 29 men began turning out 132 magneto assemblies per hour, or 1,188 per 9-hour day,", |
| sim/params/magneto_A.json | 113 | text | `132 magneto` | "quote": "the 29 men began turning out 132 magneto assemblies per hour, or 1,188 per 9-hour day,", |

## Failures in plain words

- Check 1: magneto_A does not load (37 problems); its 3 KPIs score 0
- Check 1: magneto_B does not load (13 problems); its 3 KPIs score 0
- Check 1: magneto_B_early does not load (14 problems); its 3 KPIs score 0
- Check 3: magneto_A: does not load, every subtest scores 0
- Check 3: magneto_B: does not load, every subtest scores 0
- Check 3: magneto_B_early: does not load, every subtest scores 0
- Check 4 (Lifelike visuals): not run: no docs/qa/round-01.visual.json (critic rubric and blind test not done; no 3D world yet).
- Check 5 (Interaction): not built: no ui/ directory.
- Check 6 (Performance): not built: no 3D client and no perf run output.
- Check 7: 62 of 97 parameter references in scenarios do not resolve to a sourced or estimated value (gaps or missing ids; listed in details)
- Leakage: 3 hit(s) under sim/ (see table above).
