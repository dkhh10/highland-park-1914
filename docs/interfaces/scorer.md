# Interface: scorer (`scorer/`)

Status: v0.2 (2026-12-09; v0.1 Phase 1). Owner: chief architect. The rubric is
`docs/quality_checklist.md` (frozen); readings of it are in D001 and D006
(`docs/decisions.md`). Never weaken a check to make a number pass.

## Changes since v0.1

1. **Scratch by default, rounds only on request.** `npm run score` prints the summary and
   writes `scorer/out/score.md` and `scorer/out/score.scores.json` (git-ignored, overwritten
   each run, headed "Scratch scorer run (not a QA round)"). Only `npm run score -- --round`
   allocates and writes the next `docs/qa/round-NN`. The QA critic uses `--round`; builders
   never do.
2. **Leakage scan** also covers `assets/` (manifest and layout JSON, `.gltf` as text, `.glb`:
   the JSON chunk only), with the reviewed allowlist `scorer/leakage_allow.json`. Two phrases
   added to the patterns (D010 e). No pattern was loosened.
3. **Sensitivity section** (unscored, D010 b): declared alternative parameter tables run next
   to the baseline.
4. **Information lines**: share of estimated values in `world/layout/*.json`; per-station
   unit and cycle figures are in the sim's KPI report (sim_api.md v0.4).

## Commands

- `npm run score` : runs every automated check, prints the summary table and writes the
  report to the scratch directory `scorer/out/` (never a numbered round). Exits 0 even when
  checks fail (failing is a result, not a crash). `--scope slice1|slice2|all` selects lines;
  `--no-write` writes nothing.
- `npm run score -- --round` : the same run, written as the next `docs/qa/round-NN.md` and
  `docs/qa/round-NN.scores.json` (refuses to overwrite). For the QA critic's rounds only.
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

Leakage test (part of check 7 output, reported as its own line): grep the `scanDirs` of
`scorer/leakage_patterns.json` (`sim/`, `ui/`, `world/`, `assets/`) for target values and
for the headline output figures listed there, KPI-like keys in `sim/params` and
`sim/scenarios`, and scorer imports. `.glb` files: only the JSON chunk is scanned (it holds
names, extras and the binary layout; the geometry chunk is not text). Fitted values outside
the worker table are always hits.

Reviewed exceptions: `scorer/leakage_allow.json` (`leakage_allow/0.1`), empty unless the chief
architect adds an entry. Each entry: `file`, exactly one of `jsonPath` (a JSON path such as
`$.accessors[51].count`, for JSON files and the JSON chunk of a `.glb`) or `linePattern`
(a regular expression the hit's line must match), `value` (the matched value or pattern, as
the scan reports it) and `reason`. An entry covers only hits with the same file and value at
that place. Every round reports "N allowlisted hits" with their reasons; an entry that
matches no hit is stale and fails the scan, as does an invalid allowlist. The scan passes only
with no hit outside the allowlist, no stale entry and a valid allowlist.

Sensitivity tables: `sim/params/sensitivity/*.json` are never loaded as a baseline (the sim
reads only a scenario's `paramTables`; check 7's baseline index lists `sim/params/*.json`
only, so they do not trip its duplicate-id rule). Each is checked on its own by check 7 item
(b) (every non-gap entry's source resolves) and by the leakage scan.

A check that cannot run reports score 0 with a reason. The overall is the mean of checks
1 to 7 with check 2 double when present; the round file always shows all sub-scores.

## Sensitivities (unscored)

A scenario may declare alternative parameter tables (D010 b):

```json
"sensitivity": [{"id": "magneto_B.both_sides", "basis": "D010 (b) ...",
                 "replace": {"magneto_B.json": "sensitivity/magneto_B_bothsides.json"}}]
```

The sim ignores the field. The scorer runs the scenario with the replaced tables under the
check-1 protocol (same seeds, warm-up shift, one measured shift) and reports, next to the
baseline: units per shift, labour minutes per unit, interval, lead time and WIP (mean and
seed range), the target and the deviation of both where a builder-scope target exists, the
entries whose value differs and any id difference. A declaration that cannot run (table
missing, outside `sim/params/sensitivity/`, does not load) is reported as "not run" with the
reason. Never part of any score.

## Round file

`docs/qa/round-NN.md` (or the scratch report): git commit hash, date, scope, a header
warning when fitted values come from a calibration flagged not converged, summary table,
then per check the raw numbers (per scenario, per KPI, per seed spread), then the leakage
section (hits, allowlisted hits with reasons, stale entries), then the sensitivity section,
then a diagnostics section (information only, never scored: input consistency of paced
lines, the incomplete-work policies side by side, and the share of estimated values in
`world/layout/*.json`), then failures in plain words. `round-NN.scores.json` (schema
`scores/0.2`, with `kind: "round" | "scratch"`) holds the same numbers for the benchmark log;
diagnostics and sensitivities sit outside `checks`.

`npm run parity` runs only the browser-parity subtest and prints it; it writes nothing.
