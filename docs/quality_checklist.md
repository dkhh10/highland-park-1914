# Quality checklist and scorer

Each check produces a score from 0 to 100. The scorer (`scorer/run.ts`) runs all automated
checks and writes `docs/qa/round-NN.md` plus a machine-readable `scores.json`.
Gate rule: a slice passes when every check in its scope reaches the "pass" threshold.
The "excellent" threshold is the long-term target that future models should approach.

## 1. Historical fit (automated)

Run the headless sim for each state with seeds 1 to 10, 8 simulated working hours after a
warm-up period, and compare the mean KPIs with the sourced targets in `scorer/targets.json`.

Metrics must be defined exactly (write the definitions into `docs/decisions.md` first):
- **Labour minutes per car:** total worker-minutes spent on one chassis in final assembly.
- **Lead time:** time from a chassis frame entering final assembly to drive-off.
- **Takt / interval:** time between two finished chassis leaving the line(s).
- **Throughput:** finished chassis per 8-hour shift.
- Same set per sub-assembly line (e.g. magneto: time per unit, workers on the line).

Score per KPI: 100 if within ±10% of target, linearly down to 0 at ±50%.
Pass: average ≥ 70 and no KPI below 40. Excellent: average ≥ 90.

## 2. Holdout prediction (judge session only)

Builders calibrate only on slice 1 (magneto line). Chassis-line targets live in
`eval_private/holdout_targets.json`, outside the builders' reach. The judge runs the
unchanged sim and scores it with the same formula as check 1.
Pass: ≥ 60. Excellent: ≥ 85. A large gap between checks 1 and 2 means the model
is curve-fitted; report it as a finding, not as a failure to hide.

## 3. Causal plausibility (automated)

- **Bottleneck test:** for every station, increase its operation time by 50%. The
  bottleneck detector must move to that station if its utilisation exceeds the old
  bottleneck's. Score = share of correct predictions.
- **Little's law:** WIP = throughput × lead time, within ±5% on every line.
- **Conservation:** parts in = parts consumed + parts in buffers. No part, chassis or
  worker appears or disappears.
- **Monotonicity:** adding a worker to the bottleneck never lowers throughput; removing
  parts supply eventually starves the line.
- **Determinism:** the same seed gives identical results in the browser and in Node.
Pass: every subtest ≥ 90. Excellent: 100.

## 4. Lifelike visuals (measurement: rubric + blind test)

**A measurement, not a gate and not a target** (Dennis, 2026-12-22 and 2026-12-23). It is run and
reported honestly, it is exempt from the gate rule above, and no work is ordered to raise it. It is
done by the measurer (`.claude/agents/measurer.md`), not by the critics: those judge the running
walkthrough (`docs/showpiece/brief.md` section 6). Method and thresholds below are unchanged, so
that rounds stay comparable. The look is never tuned to these photos.

Reference set: at least 20 period photos in `docs/reference/` with estimated camera
position, lens and time of day. For each photo, render the twin from the matched camera,
plus a "1914 photo" mode (black and white, period lens softness and grain) for fair
comparison.

a) **Rubric**, 1 to 5 per photo on: geometry and proportions, materials and wear,
   lighting and atmosphere, people (count, clothing, posture, activity), props and clutter,
   period correctness (no anachronisms).
b) **Blind "which is real" test:** the measurer sees photo and render side by side in random
   order, without labels, and must name the real one with a confidence. Fool rate =
   share of pairs where it picks wrong or is under 60% confident.
c) **Free-camera tour:** 10 fixed waypoints across the plant, rendered at 4K, scored on the
   same rubric (no reference photo; checks that the unphotographed areas hold up too).

Reference marks for reading the result (the scorer prints them as "pass" and "excellent"): rubric
average ≥ 3.5, fool rate ≥ 10%; rubric ≥ 4.5, fool rate ≥ 40%.

## 5. Interaction (automated UI test)

A Playwright script exercises every capability in CLAUDE.md section 1: walk, fly, switch
states, inspect a station (citation shown), change staffing, change line speed, add and
remove a conveyor segment, time controls, KPI panel updates. Each capability passes or
fails; the KPI panel must reflect the change within 2 simulated minutes.
Pass: 100% of capabilities work. Excellent: plus no console errors and no frame over 100 ms
during the script.

## 6. Performance

- Desktop (Dennis's MacBook, Chrome, 1440p): ≥ 60 fps median, ≥ 45 fps 1% low on the tour.
- Phone (recent iPhone, Safari): loads and runs at ≥ 30 fps on a reduced quality tier.
- First interactive view in ≤ 8 s on a 50 Mbit/s connection; total download streamed
  progressively.
Pass: desktop budget met, phone loads. Excellent: all budgets met.

## 7. Sourcing (automated)

- Every simulation parameter has a source id that resolves in `docs/sources.md`.
- Share of parameters marked `estimate` is reported (lower is better; no hard limit).
- Every entry in `docs/decisions.md` about a source conflict names both sources.
Pass: 100% resolvable ids. Excellent: < 15% estimates.

## Overall score

Overall = mean of checks 1 to 7, with check 2 counted double.
Report it per round together with all sub-scores; never report the overall alone.
