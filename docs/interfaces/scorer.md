# Interface: scorer (`scorer/`)

Status: v0.1 (Phase 1). Owner: chief architect. The rubric is `docs/quality_checklist.md`
(frozen); readings of it are in D001 and D006 (`docs/decisions.md`). Never weaken a check
to make a number pass.

## Commands

- `npm run score` : runs every automated check, writes the next `docs/qa/round-NN.md` and
  `docs/qa/round-NN.scores.json`, prints the summary table, exits 0 even when checks fail
  (failing is a result, not a crash). `--scope slice1|slice2|all` selects lines.
- `npm test` : unit tests of the engine and of the scorer itself.

## `scorer/targets.json`

```json
{
  "schema": "targets/0.1",
  "targets": [
    {"id": "magneto.A.labour_min_per_unit", "scenario": "magneto_A", "kpi": "labourMinPerUnit",
     "value": 0, "unit": "min", "source": "S001", "locator": "p.112 (leaf 135)",
     "quote": "...", "measured": "what and when, per D001", "confidence": "high"}
  ]
}
```

- Builders' file holds magneto (slice 1) targets only until the slice-2 holdout judgement
  has been run (D003). Chassis scenarios are run and their KPIs reported with "no target
  in builder scope".
- The scorer is the only reader of this file. A scorer self-test fails if any file under
  `sim/` or `ui/` or `world/` imports it or contains one of its values next to a KPI name.

## Checks and how each is scored

| # | Check | Phase 1 implementation |
|---|---|---|
| 1 | Historical fit | For each scenario with targets: seeds 1 to 10, warm-up then one shift (D006). Per KPI: 100 within ±10% of target, linear to 0 at ±50%. Report mean KPI, per-seed spread, per-KPI score, average, minimum. Pass: average ≥ 70 and none below 40 |
| 2 | Holdout | Not run by builders. Reported as "judge only" and excluded from the builders' overall; the judge's formula counts it double |
| 3 | Causal plausibility | Subtests per scenario: bottleneck test (each station +50% op time, detector must move there if its utilisation exceeds the old bottleneck's), Little's law (WIP vs throughput × lead time, ±5%), conservation (units, parts, workers), monotonicity (worker added at the bottleneck never lowers throughput; supply cut starves the line), determinism (same seed, same `stateHash` twice in Node; browser parity: the same plan in Node and in the Web Worker inside headless Chrome/Chromium via Playwright, identical hashes at six checkpoints, KPI report, event stream and snapshot replay, else 0; 0 with the reason if no browser can be launched). Pass: every subtest ≥ 90 |
| 4 | Lifelike visuals | Critic-run. Scorer reads `docs/qa/round-NN.visual.json` if the critic wrote one, else 0 "not run" |
| 5 | Interaction | Runs the Playwright suite if `ui/` exists, else 0 "not built" |
| 6 | Performance | Reads the perf run output if present, else 0 "not built" |
| 7 | Sourcing | Every param id used by a scenario resolves; every `source` resolves in `docs/sources.md`; share of `estimate` + `derived` reported separately; gaps used by scenarios listed; D-entries about source conflicts name both sources. Score 100 only if all ids resolve; report the estimate share |

Leakage test (part of check 7 output, reported as its own line): grep `sim/` for target
values and for the headline output figures listed in `scorer/leakage_patterns.json`.

A check that cannot run reports score 0 with a reason. The overall is the mean of checks
1 to 7 with check 2 double when present; the round file always shows all sub-scores.

## Round file

`docs/qa/round-NN.md`: git commit hash, date, scope, a header warning when fitted values
come from a calibration flagged not converged, summary table, then per check the raw
numbers (per scenario, per KPI, per seed spread), then the leakage line, then a
diagnostics section (information only, never scored: input consistency of paced lines and
the incomplete-work policies side by side), then failures in plain words.
`round-NN.scores.json` holds the same numbers for the benchmark log; diagnostics sit
outside `checks`.

`npm run parity` runs only the browser-parity subtest and prints it; it writes nothing.
