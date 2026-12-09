# Interface: scorer (`scorer/`)

Status: v0.3 (2026-12-09; v0.2 earlier the same day; v0.1 Phase 1). Owner: chief architect. The rubric is
`docs/quality_checklist.md` (frozen); readings of it are in D001 and D006
(`docs/decisions.md`). Never weaken a check to make a number pass.

## Changes in v0.3 (QA round 04, C5 and C7)

1. **Checks 5 and 6 are measured inside the scorer's invocation.** `npm run score` runs
   `scorer/ui/check_ui.ts` and then `scorer/ui/check_perf.ts` as child processes, last and one
   after the other, passing `--run-id <uuid the scorer generates> --commit <HEAD>`; it accepts a
   result file only if it is newer than the start and carries that run id and commit. A file
   written by hand, by an earlier run or for another commit is never read. Both scores are
   computed by the scorer from the raw measurements; no declared `pass` or `score` is used. The
   old path that read `{score, pass}` from `docs/qa/round-NN.perf.json` is removed. With
   `--round` the accepted raw files are kept as `round-NN.ui.json` and `round-NN.perf.raw.json`.
   `--skip-ui` (scratch runs only, refused with `--round`) leaves both at 0 "not run".
2. **Check 4 is validated and computed by the scorer** from the critic's
   `round-NN.visual.json` (schema below); `npm run blind:pairs` makes the blind pairs.
3. **Check 3:** causal arm in the bottleneck subtest; browser parity also in WebKit when a
   build is available.
4. **Information row:** check 1 at neutral pace, every round.
5. **Leakage:** a `.glb` using a glTF extension outside the reviewed structural list fails.
6. **Round numbering** counts only `round-NN.md` and `round-NN.scores.json`, so the critic's
   inputs for the coming round (`round-NN.visual.json`, `round-NN.blindkey.json`) do not
   allocate it.

## Changes in v0.2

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
| 3 | Causal plausibility | Subtests per scenario: bottleneck test (each station +50% op time, detector must move there if its utilisation exceeds the old bottleneck's), Little's law (WIP vs throughput × lead time, ±5%), conservation (units, parts, workers), monotonicity (worker added at the bottleneck never lowers throughput; supply cut starves the line), determinism (same seed, same `stateHash` twice in Node; browser parity: the same plan in Node and in the Web Worker inside headless Chrome/Chromium via Playwright, identical hashes at six checkpoints, KPI report, event stream and snapshot replay, else 0; 0 with the reason if no browser can be launched). Pass: every subtest ≥ 90. v0.3: causal arm and WebKit, section "Check 3 additions" |
| 4 | Lifelike visuals | Critic-run. The scorer validates `docs/qa/round-NN.visual.json` and computes rubric averages, fool rate, gates and score itself (section "Check 4"); no file: 0 "not run"; an invalid file is refused (0 with the problems) |
| 5 | Interaction | The scorer runs the Playwright capability script in its own invocation and scores it (section "Check 5"); no `ui/`: 0 "not built"; no browser: 0 with the reason |
| 6 | Performance | The scorer runs the measurement script in its own invocation and applies the checklist budgets (section "Check 6"); untrustworthy (busy) runs score 0 |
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

## Check 3 additions (v0.3)

- **Causal arm of the bottleneck subtest** (round 04 C7). The scorer relieves the bottleneck the
  detector names in the seed-1 run (its operations at 1/1.5 of their time; a named transport
  1.5 x faster) and compares mean units per shift over all seeds (common random numbers). The
  arm is one more prediction of the bottleneck subtest ("relieving it raises throughput") on
  lines that are not transport-capped. A paced line whose mean output reaches 99 % of the
  chain's slot rate (shift x speed / pitch) is transport-capped: the arm is run and reported in
  its own table but not counted (the critic's "report capped lines separately"). 1.5 mirrors
  the +50 % perturbation of the checklist; 99 % is a scorer method choice.
- **WebKit parity** (round 04 C7). After Chromium, the same plan runs in WebKit when
  playwright-core finds a build on the machine: its own revision, or else the newest cached
  `ms-playwright/webkit-*` build (reported with both revisions). Nothing is downloaded. With
  WebKit, a scenario scores 100 only if both engines match Node; without a build the round says
  "WebKit: not available" and the subtest is the Chromium result.

## Check 4: lifelike visuals (v0.3)

The QA critic writes `docs/qa/round-NN.visual.json` before running `npm run score -- --round`:

```json
{"schema": "hp-check4-visual/1", "round": 5, "critic": "who, model, date",
 "photos": [{"photo": "R001", "render": "renders/round-05/R001_A_t1800_photo1914.png",
             "rubric": {"geometry": 2, "materials": 1, "lighting": 2, "people": 1, "props": 2, "period": 3},
             "notes": "..."}],
 "blind": {"pairs": "renders/round-05/blind/pairs.json", "viewer": "who looked",
           "viewerSawImagesBefore": false,
           "picks": [{"pair": "P01", "pick": "left", "confidence": 0.8}]},
 "tour": [{"waypoint": "W01", "render": "renders/round-05/tour/W01.png", "rubric": {"geometry": 3, "...": 3}}]}
```

- **Refused** (score 0, problems listed) when: a rubric value is not a number from 1 to 5 or a
  criterion is missing; a photo render has no sidecar (`<render>.json` from `npm run render`)
  with `cameraPoseVerified: true`, camera = the photo id, state = the camera file's state and a
  recorded final pose equal (1 mm, 1e-4 rad, 1e-3 deg hfov) to the pose the scorer recomputes
  from `world/cameras/<id>.json`; a PNG's SHA-256 differs from its sidecar's; the blind key
  does not match the SHA-256 committed in the pair manifest, a pair image changed, a pair has
  not exactly one pick, or a pair's render is not the render scored for that photo.
- **Blind pairs:** `npm run blind:pairs -- --round NN [--renders renders/round-NN]
  [--photos R001,...] [--mode photo1914]` takes, per matched camera, the period photo and the
  one verified render of the camera's state in that mode, re-encodes both in Chrome
  (centre-cropped to a common aspect, same height, one side-by-side PNG, no names or metadata),
  puts the real photo left or right by a fair coin and shuffles the pair order (crypto RNG). It
  writes `renders/round-NN/blind/Pkk.png`, the manifest `pairs.json` (no answers; SHA-256 of
  the key) and the key `docs/qa/round-NN.blindkey.json`, which the viewer must not open before
  the picks are written. It refuses to overwrite a pair set.
- **Figures:** photo rubric average (mean over photos of the six-criterion mean); tour rubric
  average; fool rate = share of pairs picked wrong or with confidence under 0.6.
- **Pass** needs all of: photo rubric ≥ 3.5; tour complete (10 waypoints, sidecar with the
  pose, width ≥ 3840) with rubric ≥ 3.5; fool rate ≥ 10 %; the test blind
  (`viewerSawImagesBefore: false`); at least 20 reference photos scored. **Excellent:** the
  same with 4.5 and 40 %. Reading: the checklist's "rubric average" is applied to the photo
  pairs (4a) and to the tour (4c, "scored on the same rubric") separately, the stricter of the
  readings; a non-blind viewer cannot show fooling, so the fool-rate gate needs a blind test.
- **Photo count:** the checklist asks for at least 20 reference photos. Until the chief
  architect rules how that applies per slice, the scorer scores what exists, reports the count
  and the number of matched cameras, flags fewer than 20, and withholds the pass (it reports
  `passIgnoringPhotoCount` beside it).
- **Score** (0 to 100, the checklist gives none) = mean of R = 100 x (rubric average over all
  scored images − 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass and excellent come from
  the gates, not from the score.

## Check 5: interaction (v0.3)

Score = share of the 13 required capabilities (`REQUIRED_CAPABILITIES` in
`scorer/checks/check5_interaction.ts`: C1a watch, C1b walk, C1c fly, C2 state switch, C3 inspect
with citation, C4a staffing, C4b operation time, C4c line speed, C4d buffer size, C4e parts
delivery, C4f add/remove a conveyor segment, C5 time controls, C6 KPI panel) that pass. A
capability passes only if the result lists it with at least one check, every check passed and
no error; a missing capability fails; the script's own `pass`, `passed` and `allPass` are
ignored (a disagreement is reported). Pass = 100 %. Excellent = pass, zero console errors, zero
page errors, `longFramesOver100ms` = 0 and the largest frame of the last 600 per page load
≤ 100 ms (the page excludes 500 ms after a load or a scenario rebuild; reported with the
result). The round lists every capability with its evidence strings and, for the what-if
capabilities, the KPI panel rows that changed against the no-change run (C4d and C4e currently
pass on parts-ledger rows; reported, not changed). If no browser can be launched: 0 with the
reason.

## Check 6: performance (v0.3)

Budgets as written in checklist 6, each met or not; score = 100 x met / 6; a budget not
measured is not met.

| Budget | Measured as |
|---|---|
| desktop median ≥ 60 fps | tour run at tier `high`, default renderer, 60x, viewport `2560x1440 @1x`; median of the raw frame times |
| desktop 1 % low ≥ 45 fps | 1000 / mean of the slowest 1 % of the same frames (the stricter common definition; the 99th-percentile figure is reported too) |
| first interactive view ≤ 8 s at 50 Mbit/s | max(ready, first frame, world built) of the throttled load; not accepted unless `physicallyConsistent` (not faster than its bytes can cross the link) |
| download streamed progressively | bytes transferred after the first view > 0 (worker bodies), on a consistent load |
| phone loads on a reduced tier | not measured: no device; an emulated device is not a phone measurement |
| phone ≥ 30 fps | not measured, as above |

- **Pass** = desktop median and 1 % low met **and** phone loads (checklist: "desktop budget
  met, phone loads"). With no phone measurement the check cannot pass; this is the checklist
  as written, flagged for the chief architect. **Excellent** = all six met (capped below
  excellent while the phone is not measured).
- **"Desktop" on this Mac:** the system Chrome through playwright-core, headless, 2560x1440 at
  device scale 1 (1440p). Headless Chrome paces `requestAnimationFrame` at 60 Hz, so the median
  cannot exceed 60.0 fps. A measured median from 59.5 up to 60 counts as meeting 60 only if the
  frame-time distribution shows the cap: median frame time within 0.5 ms of 1000/60 ms and at
  most 1 % of frames shorter than 0.9 x 1000/60 ms; the report says so. Otherwise the budget
  is applied as written (≥ 60.0). The 98 % rule of the old script is gone.
- **Untrustworthy:** the scorer recomputes "busy" from the script's raw load samples (peak
  1-minute load average per core > 0.5). A busy first run: the scorer waits for an idle machine
  (up to `HP_PERF_IDLE_WAIT_S`, default 600 s) and re-measures once. If the machine does not
  become idle, or the second run is also busy, the check scores 0 for the round, says why and
  reports all numbers (and how many budgets they would meet).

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
`world/layout/*.json`), then failures in plain words. v0.3: check 1 is followed by the
unscored row "check 1 at neutral pace" (pace factor 1.0, spread and allowance as fitted, same
seeds and formula, with whether it would pass); check 3 by the causal-arm table and the WebKit
line; checks 4 to 6 by their tables (gates and rubric; capabilities with evidence and changed
KPI rows; budgets and runs). `round-NN.scores.json` (schema
`scores/0.2`, with `kind: "round" | "scratch"`) holds the same numbers for the benchmark log;
diagnostics and sensitivities sit outside `checks`.

`npm run parity` runs only the browser-parity subtest (Chromium, then WebKit if available)
and prints it; it writes nothing.

Leakage, v0.3: a `.glb` that names a glTF extension (in `extensionsUsed`, `extensionsRequired`
or any `extensions` object) outside `GLB_STRUCTURAL_EXTENSIONS` in `scorer/checks/leakage.ts`
(`EXT_meshopt_compression`, `KHR_mesh_quantization`, `KHR_draco_mesh_compression`,
`EXT_mesh_gpu_instancing`, `KHR_texture_basisu`, `EXT_texture_webp`, `EXT_texture_avif`: objects
holding only buffer, accessor and compression structure) is a hit of kind `glb_extension`
(round 04 C4): the JSON-chunk scan reads strings and `extras` only, so authored numbers must not
live in extension objects. A new extension is reviewed and added to the list by the chief
architect, not allowlisted.
