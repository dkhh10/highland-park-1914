# Interface: scorer (`scorer/`)

Status: v0.5 (2026-12-10; v0.4, v0.3 and v0.2 on 2026-12-09; v0.1 Phase 1). Owner: chief architect. The rubric is
`docs/quality_checklist.md` (frozen); readings of it are in D001 and D006
(`docs/decisions.md`). Never weaken a check to make a number pass.

## Changes in v0.5 (QA round 06 critic notes N7, N9)

Every change makes the scorer stricter or records more; no threshold was relaxed. Items 4, 6
and 7 below are information only and change no score.

1. **Check 6, phone result path.** The checklist's phone line ("loads and runs at >= 30 fps
   on a reduced quality tier"; pass needs "phone loads") is now read from owner-reported records
   `docs/qa/phone/round-NN.phone.json` (schema `hp-phone-record/1`), created only by
   `npm run phone:record -- --code "<code>" --device "<device line>" --by "<who>" [--round NN] [--dry-run]`.
   The command parses and validates the code, resolves the build commit in git, and writes the
   record (never overwrites; a second record of a round gets `-2`, `-3`). Fields: device string
   and its parsed model / browser, backend, tier, viewport, load times (ready, built, complete),
   median fps, 1 % low, p99, max frame, long frames, frames, measured and requested duration,
   build commit (short and full), the raw code, who entered it and when.
   - **Code `HP6/2`** (one line, fields separated by ` | `):
     `HP6/2 | c 1a2b3c4 | dur 60.0/60 | n 3580 | med 59.9 | low1 41.2 | p99 45.0 | max 83ms | long 0 | ready 1.2s | built 2.9s | complete 9.8s | low/webgl2 | 1170x2532 | d 9f3a01bc | k 4be2c7d0`.
     `c` = short build commit (7 hex) with a trailing `+` when the build had uncommitted changes;
     `dur` = measured / requested tour seconds; `n` = frames; `med`, `low1`, `p99` in fps;
     `max` in ms; `long` = frames over 100 ms; `ready`, `built`, `complete` in s since navigation
     (`complete -` when the tour did not complete); tier / backend; viewport in CSS pixels;
     `d` = CRC-32 of the exact device line; `k` = CRC-32 of the canonical text of every field
     before `k` (whitespace removed, lower-cased, fields joined by `|`). CRC-32 is the IEEE
     polynomial (zlib `crc32`, check value `cbf43926` for "123456789"), 8 lower-case hex.
     The parser refuses a v1 code (`HP6 | med ...`, no commit, no checksum) with a message naming
     the frontend request below, a checksum mismatch (a misread digit), and inconsistent figures
     (low1 <= p99 <= med, max frame >= 1000 / low1, frames per second of tour >= low1, mean fps
     <= 130, complete >= ready and built, known tier and backend).
   - **Rules.** Phone loads = a counted record (current build) on a recent iPhone in Safari
     (parsed from the device line; Chrome, Firefox, Edge, Opera, Google app and DuckDuckGo on iOS
     are not Safari) at a reduced tier (low or medium), whose tour completed
     (`complete` present, measured duration >= 60 s and >= 95 % of the requested). Phone fps =
     the lowest median fps of the counted, qualifying records >= 30 (the checklist says "runs at
     >= 30 fps"; read as the median, as for the desktop budget); a 1 % low under 30 is flagged,
     not failed. Phone fps is not met without phone loads. A record is re-checked on every run
     (code parsed again, checksum, device CRC, figures equal to the code); an edited record is
     refused.
   - **Which build counts.** A record counts when its commit is the scored commit, or an
     ancestor of it whose differences to the scored commit lie only under `docs/`, `renders/`,
     `scorer/`, `.claude/`, `CLAUDE.md` or `README.md` (the site the phone loaded is then the
     same; called "build-identical"). Any other commit is **"stale, not counted"**; a dirty build
     (`c xxxxxxx+`) is never counted. This is a deliberate reading of "a record for another
     commit is stale": the alternative would void a phone run whenever a QA note is committed.
   - The scorer prints on every run with phone records: **phone figures are owner-reported and
     not machine-verified** (the checksum detects misreading, not invention).
   - **Frontend request (not done here; `ui/` is not the scorer's):** the `?perf=1` page must
     (a) embed the build commit at build time (Vite `define`: `git rev-parse --short=7 HEAD`,
     plus a dirty flag from `git status --porcelain --untracked-files=no`); (b) show the `HP6/2`
     code above, with `c`, `dur` (measured/requested), `d` and `k` computed in the page exactly as
     specified (reference encoder: `formatPhoneCode` in `scorer/lib/phone.ts`); (c) show the
     device line `<w>x<h>@<dpr>; <navigator.userAgent>` that `d` covers; (d) make the copy button
     copy the code and that exact device line. Until then no phone record can be made and phone
     loads stay "no record".
2. **Check 4c, tour approval tied to content.** `approvedBy` counts only with
   `approvedSha256` = SHA-256 of the canonical waypoint list (`npm run tour:hash` prints it;
   canonical = waypoints sorted by id, keys sorted, the commentary field `notes` left out, so a
   pose, state or new field change lapses the approval). Missing hash: 4c "not run, approval not
   tied to content"; different hash: "not run, approval lapsed". The scorer writes no approval.
   The approval of round 06 has no hash and lapses by design until the chief architect or the
   QA critic re-approves.
3. **Check 5, C4d/C4e "flow".** A KPI panel row counts as flow only if it is throughput (per
   hour, per shift, units), WIP, lead time (mean, p90), interval or labour per unit (window or
   total) and it moved by more than seed noise: the sample SD of that panel figure in the
   no-change run of the same protocol, replayed headless over the scorer's seeds, and visibly at
   the panel's display precision. Other rows alone (wait for parts, station rows, bottleneck,
   ledger) are **supply effect only**: the capability passes, "excellent" is withheld, and the
   report lists both. `check_ui.ts` now records the panel values before and after, t0, scenario
   and seed; the protocol constants live in `scorer/lib/flow_noise.ts` and are shared with the
   UI script. Results without recorded values are judged by a Node replay only when its state
   hashes equal the browser's (round 06 C4d: equal, `351c090dd6bf429b` / `8aa2c2b15950d3a3`,
   no flow row changed: supply effect only); otherwise "no evidence", flow not shown.
4. **Check 4, render tier (flag only).** Each scored render's tier and backend come from its
   sidecar (`renderer.tier`, `renderer.backend`; the requested `tier` beside it). After check 6
   the scorer compares them with the desktop run check 6 measured and flags a difference or a
   sidecar without the fields. No score, gate or pass effect. The round-06 sidecars already carry
   the fields (high / webgpu), so no frontend request.
5. **World layout attribution (check 7 failure line).** Every number in `world/layout/*.json`
   is counted once over a fixed denominator as sourced, estimate or unattributed (rules in
   `scorer/lib/layout_share.ts`):
   - sourced: under a `source` / `src` / `<key>_src` whose ids (S###, one or several) **all**
     resolve in `docs/sources.md`; an id that does not resolve makes the number unattributed
     ("unresolved");
   - estimate: attribution text starting `estimate` or `derived`; and **per-item photo
     provenance**, read explicitly as an estimate, never as sourced: an object with `photo` (one
     or more ids, each a `### Rnnn` entry of `docs/reference/photo_index.md`), a non-empty
     `confidence` and a reason (its own non-empty `why`, or a `group` naming a top-level `groups`
     entry with a non-empty `why`). `simulated: false` and `illustrative: true` are not
     attribution. A position judged from a photograph is an estimate with a photographic basis;
   - unattributed: everything else.
   Reported: sourced, estimate and unattributed shares (they add up to 1) and the not-sourced
   share (estimate + unattributed), which adding unattributed numbers cannot improve (the v0.4
   "estimate share" could). **Any** unattributed number (threshold `LAYOUT_UNATTRIBUTED_MAX` = 0)
   is a check-7 failure line that withholds the pass; the score stays the sim-parameter item
   score. Why 0: guardrail 2 allows no input value without provenance; each current case is
   cured by one field (a `derived` note on counts and mesh statistics, a `_src` on a plant
   value); and any allowance is headroom new numbers can fill unseen, as 690 did in round 06.
   Current files: 2088 numbers; sourced 627 (30.0 %), estimate 1395 (66.8 %, of which 628 by
   photo provenance), unattributed 66 (3.2 %: `background_se.json` 62 = `summary` 4,
   `cameras` 10, `assets[].triangles` 48; `plant.json` 4 = `structure.bldg.shop.blocks[0,2].X`);
   not sourced 70.0 %. Check 7 therefore fails on this line until those 66 are attributed.
6. **Check 3, paired view of the relief arm.** The scores file now holds, per scenario, the
   units per shift per seed of the base and the relieved runs, their per-seed differences and a
   paired t (mean difference / (SD / sqrt n), df n - 1, one-sided p for "relief raises
   output", Student t through the regularized incomplete beta). It is printed beside the noise
   rule, which stays the gate. magneto_B (seeds 1-10, relieving `magneto.B.s10`): differences
   7, 11, 6, 2, 1, 9, 4, 3, 3, 9; mean 5.5, SD 3.41, t = 5.10, df 9, one-sided p = 0.0003; the
   noise rule (gain 5.5 vs threshold 6.40) still says "not raised". The two disagree because the
   noise rule compares the gain with the seed-to-seed spread of single runs, the paired test with
   the spread of the per-seed gains (common random numbers).
7. **Check 6, GPU (information only).** Obtainable without privileges on macOS: `ioreg -r -l
   -w0 -c IOAccelerator` gives the driver's whole-GPU Device / Renderer / Tiler utilisation and
   the processes holding a GPU connection, about 20 ms per call; there is no per-process GPU time
   (that needs `powermetrics`, i.e. root). Each competing-load sample now carries those figures
   and the GPU-holding processes outside the run's own tree that used CPU in the interval;
   check 6 reports peak and mean utilisation (own rendering included) and those clients. The
   trust rule is unchanged (CPU competing load, D012).
8. Scorer version `v0.5`. New commands: `npm run phone:record`, `npm run tour:hash`.

## Changes in v0.4 (QA round 05 critic notes N4.1 to N4.10, N6)

Every change makes the scorer more correct or stricter; no threshold was relaxed.

1. **Check 4, tour sidecars (bug fix).** `render.ts` writes `pose` as an object
   `{position: [x, y, z], yaw, pitch, hfovDeg}`; v0.3 required a string and refused every tour
   render of round 05 ("records no pose"). The check now validates the object and the final
   `cameraPose` against `world/cameras/tour.json` (same tolerances as photo renders), the
   waypoint id and the state. Tested against the real round-05 sidecars
   (`scorer/test/fixtures/round05_tour_*.json`).
2. **Check 4c provenance and spread.** The tour counts only if `world/cameras/tour.json`
   carries `approvedBy` naming the chief architect or the QA critic (the builder who chose the
   waypoints cannot approve them). Without it, 4c is **not run**: the tour is left out of every
   figure (R, averages) and the tour gate is not met. Two waypoints within 1.0 m and 10 deg
   of view direction make an approved tour **invalid** (same consequence). The report gives
   the waypoint bounding box, the slice footprint (departments named by
   `world/layout/magneto_*.json`) and the share of the slice box the waypoint box covers
   (information, not a gate).
3. **Blind pairs (`npm run blind:pairs`, manifest `hp-blind-pairs/2`, key `hp-blind-key/2`).**
   The photo side is the plate crop `photoCrop` of the camera file (a whole book-page scan, whose
   caption names the real side, is never paired); a photo without `photoCrop` is refused and
   named. Both sides are centre-cropped to one aspect and resampled by the same function
   (repeated halving, then one smooth draw), each downscaled at least 2x, to the same size, so
   neither side keeps grain or resolution the other lacks. The key records `photoCrop` and the
   plan per pair; the check refuses a `/2` key pair without a crop. Pair sets made before the
   fix (`hp-blind-pairs/1`) are **invalid**: no fool rate, the fool-rate and "blind" gates are
   not met.
4. **Check 7 is gated by the leakage scan** (ruling on N4.1, guardrail 1). Any hit, stale
   allowlist entry or allowlist error makes check 7 FAIL with score 0 (`details.itemScore`
   keeps what the sourcing items alone would score); the summary's overall row says that it
   includes check 7 at 0 because the scan failed.
5. **Check 3, causal arm above noise.** On a line that is not transport-capped, relieving the
   named bottleneck must raise mean throughput by more than the run-to-run noise, stated as
   the larger sample SD (n - 1) of the per-seed units of the base and the relieved runs. The
   round table shows gain and threshold.
6. **Check 3, supply subtest (with the sim v0.5 stocks).** The cut arm now cuts deliveries
   only (the removal of finished units is kept), so the line must stop for want of parts, not
   by blocking. Three predicted what-if arms where the scenario has the elements: **C4d** a
   station stock at capacity 0 (throughput falls, wait-for-parts rises); **C4e** every reorder
   delivery delay x4 (falls iff base demand during the new delay exceeds a reorder point);
   **C4e-removal** removal interval x10 (falls iff the new removal rate is below the base
   rate; the exit buffer then records held time). Predictions within a factor 1.25 of their
   threshold are reported as borderline and not counted; "unchanged" must be exact (stocks draw
   no random numbers). Score = share of counted arms that hold, the cut arm included. The
   conservation ledger is `arrived = consumed + returned + inBuffers` (returned: surplus sent
   back when a capacity is lowered).
7. **Check 5, ledger flag.** If C4d or C4e changed only parts-ledger rows (`kpi-parts-*`) or
   recorded no changed rows, the summary flags it and "excellent" is not reachable; the
   capability itself still passes as before.
8. **Check 6, hitch analysis** (rule unchanged): per run, frames over 25 ms with count,
   duration and period (frames and ms between hitches, min / median / max), catch-up frames
   right after a hitch and all frames below 0.9 of the vsync period, in the raw report.
9. **Round hygiene.** The round header names the scorer version (`SCORER_VERSION`, v0.4);
   `--round` refuses a tree with modified tracked files (untracked files are allowed); the
   scores JSON records `scorerVersion` and `modifiedTracked`; render sidecars record the build
   `commit`, `treeClean` and `modifiedTracked`, and check 4 reports the commits of the renders.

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
7. **Check 6 trust rule (D012, later the same day):** competing load (CPU of processes outside
   the run's own process tree) replaces the 1-minute load average; threshold 4.0 cores from a
   short experiment (section "Check 6"); the scorer waits for its own children to exit before the
   run; raw schema `hp-check6-perf/2`. Budgets unchanged.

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
- `npm run phone:record -- --code "<HP6/2 code>" --device "<device line>" --by "<who>"` :
  validates an owner-read phone code and writes `docs/qa/phone/round-NN.phone.json` (v0.5;
  `--dry-run` writes nothing).
- `npm run tour:hash` : prints the SHA-256 of the canonical tour waypoints for `approvedSha256`
  and the current approval status; writes nothing (v0.5).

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
- **Untrustworthy (trust rule revised per D012, schema `hp-check6-perf/2`):** the scorer
  recomputes "busy" from the script's raw samples of **competing load**: the CPU used by
  processes outside the run's own process tree, in cores busy, per 5 s interval. The own tree is
  the scorer process and everything descended from it at the moment of the sample (the
  measurement script, Vite, the launched Chrome and its helpers, the `ps` used to sample);
  standalone (`npm run check:perf`) the root is the script's parent. Measured from cumulative
  CPU time (`ps -A -o pid=,ppid=,time=,comm=` every 5 s; delta of CPU seconds / wall seconds; a
  process new in a snapshot counts with all its CPU time). `%cpu` is not used: on macOS it is a
  decaying average over up to a minute and lags like the load average. A run is busy when any
  interval exceeds **4.0 competing cores** (`BUSY_COMPETING_CORES`, an 8-core M2). The
  1-minute load average stays in each sample for information only: it counts the run's own
  browser and lags behind the scorer's preceding simulation runs (D012: an idle scratch run was
  flagged at 0.63 per core). Each sample also lists the five largest competing processes.
  A busy first run: the scorer waits for an idle machine (competing load ≤ 4.0 cores over a 10 s
  window, up to `HP_PERF_IDLE_WAIT_S`, default 600 s) and re-measures once. If the machine does
  not become idle, or the second run is also busy, the check scores 0 for the round, says why and
  reports all numbers (and how many budgets they would meet). A result without competing-load
  samples (for example a `/1` result) cannot show trust and is busy.
- **Before the run** the scorer waits (up to 120 s) until it has no child processes left: its
  simulation work (checks 1 to 4 and 7) is synchronous and already finished, and the
  browser-parity and check 5 browsers must have exited. Not waited for: the `ps` probe and the
  esbuild transform service that tsx keeps as a direct child for the life of the process (it
  never exits; it stays own load). The wait is reported (`ownChildrenBeforeRun`).
- **Limits of the rule.** `ps` sees CPU, not GPU: a GPU-heavy competitor is caught only through
  the CPU it also uses. Work done for the run by system services outside its tree counts as
  competing (seen: `MTLCompilerService` compiling Metal shaders, up to about 1 core at page
  loads; `WindowServer` about 0.3 to 0.5 core with the desktop session open). A process that
  exits between two samples loses its last partial interval. The run's own Chrome crash handler
  is re-parented to launchd and counts as competing (it was idle in every run).

### Threshold experiment (2026-12-09, Apple M2, 8 cores, 24 GB; to be confirmed on an idle machine)

`npm run check:perf -- --skip-build --seconds 20` standalone, with n `yes > /dev/null` loops
started outside the run's tree; desktop tour (tier high, 60x, 1440p, 1200 frames). 1 % low as
scored (1000 / mean of the slowest 1 %). The machine was shared: other agents ran Blender
(including a Cycles bake), headless Chrome perf runs and Node work during part of the series,
and the desktop session (browser, terminals, WindowServer) was open throughout. From the third
series on, each run started only after competing load stayed ≤ 1.5 cores for three 10 s
windows; other agents could still start work during a run.

| loops | run | competing cores mean / peak | 1 % low fps | slowest frame ms | other load during the run |
|---|---|---|---|---|---|
| 0 | warm | 1.04 / 1.52 | 56.05 | 19.0 | desktop, git |
| 0 | r1 | 0.96 / 1.52 | 56.15 | 19.6 | desktop only |
| 0 | r3a | 2.07 / 3.62 | 56.60 | 18.6 | Blender, MTLCompilerService |
| 0 | r3b | 1.27 / 3.43 | 54.37 | 18.6 | Blender; right after the 12-loop run |
| 0 | r2 | 1.64 / 4.15 | 51.44 | 25.5 | another agent's Node and headless Chrome |
| 1 | r1 | 1.61 / 2.85 | 56.76 | 18.2 | MTLCompilerService |
| 1 | r2 | 4.05 / 6.00 | 56.79 | 17.8 | Blender, another agent's headless Chrome |
| 2 | r1 | 2.80 / 3.55 | 56.82 | 17.8 | none |
| 2 | r2 | 4.41 / 5.80 | **15.86** | **487.2**, 86.1 | Blender starting at tour start, another agent's headless Chrome |
| 4 | r1 | 4.75 / 5.79 | 56.68 | 17.8 | none |
| 4 | r2 | 5.28 / 6.22 | 56.50 | 17.9 | none |
| 4 | r4 | 6.25 / 7.62 | 56.92 | 17.9 | Blender (Cycles bake, about 4.5 cores) |
| 6 | r4a | 6.55 / 7.36 | 56.69 | 18.6 | WhatsApp (about 2 cores) briefly |
| 6 | r4b | 6.09 / 6.45 | 54.10 | 18.7 | none |
| 6 | r3 | 6.68 / 7.50 | **31.27** | **79.9**, 57.4, 56.4, 42.8 | Blender |
| 8 | r3 | 6.99 / 7.64 | 53.40 | 18.8 | none |
| 12 | r3 | 7.32 / 7.68 | 54.15 | 18.6 | Blender |

Reading. The median was 59.88 fps (the vsync cap) in every run. CPU-only busy loops did not
move the tail up to 4 loops (56.5 to 56.9 against 56.1 to 56.8 idle). At 6 loops one of two
runs without other agents' load was unchanged (56.7) and one shifted (54.1); at CPU saturation (8
and 12 loops) the 1 % low shifted by 2 to 3 fps. Every such shift was uniform (slowest frames
about 18.5 ms instead of about 17.7 ms), with no hitch. The same uniform shift appeared in the idle run
right after the 12-loop run, so part of it may be clock or thermal state rather than contention.
The two runs whose tail moved materially (15.9 and 31.3 fps: single hitches of 43 to 487 ms)
both had GPU-using competitors (Blender, and in one also another headless Chrome) at a
competing peak of 5.8 and 7.5 cores; in the first, the competing load stayed between 4.8 and 5.6
cores during the tour. A threshold taken from the busy loops alone (about 7 cores, CPU
saturation) would have accepted that run. Because `ps` cannot see GPU use, the threshold is set
below the lowest competing load at which a hitch was seen, rounded down to half the cores:
**4.0 cores**. In this table it flags both hitch runs and r2/0 loops (peak 4.15, 1 % low 51.4),
and passes every run with a competing peak up to 3.62 (all at 54.4 fps or above). It also flags
eight runs without a hitch: five whose tail did not move (1 loop with Blender and another
browser; 4 loops three times, once with a Cycles bake; 6 loops once) and three with the uniform
2 to 3 fps shift (6, 8, 12 loops). Those are re-measured after the idle wait rather than scored:
the price of a CPU-only proxy for a contention that is partly on the GPU. The threshold is not a budget, and the
budgets are unchanged. To be confirmed on an idle machine (no other agents) with repeated runs
at 0, 2, 4 and 6 loops and one controlled GPU competitor.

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
