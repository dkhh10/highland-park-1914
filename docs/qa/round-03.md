# QA round 03: scorer output

- Commit: `cc2b629f237006930d76a92a2dedac2b5d482305`
- Date: 2026-12-09T08:39:34.047Z
- Scope: all
- Seeds: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)
- Written by `npm run score` (scorer v0.1). This file is generated; the QA critic adds notes in a separate section or file.
- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. `worker.both.pace.factor` = 0.75 (CAL-03, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.variability.spread` = 0.5 (CAL-03, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0". `worker.both.allowance.share` = 0 (CAL-03, used by magneto_A, magneto_B, magneto_B_early): calibration notes: "BOUND HIT: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0".

## Summary

| # | Check | Score | Pass | Note |
|---|---|---|---|---|
| 1 | Historical fit | 82.2 | PASS |  |
| 2 | Holdout prediction | judge only | - | judge only: chassis targets live outside the builders' reach (D003); not run by builders |
| 3 | Causal plausibility | 100.0 | PASS |  |
| 4 | Lifelike visuals | 0.0 | FAIL | not run: no docs/qa/round-03.visual.json (critic rubric and blind test not done; no 3D world yet) |
| 5 | Interaction | 0.0 | FAIL | not built: no ui/ directory |
| 6 | Performance | 0.0 | FAIL | not built: no 3D client and no perf run output |
| 7 | Sourcing | 100.0 | PASS |  |
| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **47.0** | | |
| | Leakage scan (part of check 7) | 0 hit(s) | PASS | |

## Check 1: historical fit

Average 82.2, minimum 62.1. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.

| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |
|---|---|---|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | magneto_A | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 1484.00..1490.00 | 2.38 | 25.2 % | 62.1 |  |
| magneto.A.labour_min_per_unit | magneto_A | labourMinPerUnit | 13.17 min | 10.53 | 10.51..10.55 | 0.02 | 20.0 % | 74.9 |  |
| magneto.A.interval_s | magneto_A | intervalS | 27.27 s | 21.79 | 21.74..21.83 | 0.03 | 20.1 % | 74.7 |  |
| magneto.B.throughput_per_shift | magneto_B | throughput.perShift | 1335 units per 8-h shift | 1106.00 | 1095.00..1119.00 | 6.31 | 17.2 % | 82.1 |  |
| magneto.B.labour_min_per_unit | magneto_B | labourMinPerUnit | 5.03 min | 6.08 | 6.01..6.14 | 0.03 | 20.8 % | 73.0 |  |
| magneto.B.interval_s | magneto_B | intervalS | 21.57 s | 26.04 | 25.74..26.30 | 0.15 | 20.7 % | 73.2 |  |
| magneto.B_early.throughput_per_shift | magneto_B_early | throughput.perShift | 1175 units per 8-h shift | 1173.00 | 1173.00..1173.00 | 0.00 | 0.2 % | 100.0 |  |
| magneto.B_early.labour_min_per_unit | magneto_B_early | labourMinPerUnit | 7.35 min | 7.37 | 7.37..7.37 | 0.00 | 0.2 % | 100.0 |  |
| magneto.B_early.interval_s | magneto_B_early | intervalS | 24.51 s | 24.55 | 24.55..24.55 | 0.00 | 0.2 % | 100.0 |  |

**magneto_A** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.66 min, p90 17.18 min, WIP 45.87, workers assigned 29, bottleneck magneto.A.st20.

**magneto_B** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 17.37 min, p90 17.91 min, WIP 40.06, workers assigned 14, bottleneck magneto.B.s10.

**magneto_B_early** loads. Reported, not scored (no sourced target, D001/D006): lead time mean 16.36 min, p90 16.36 min, WIP 40.00, workers assigned 18, bottleneck magneto.B_early.s12.

Where the paid time goes in the measured shift (share of assigned worker-time over all stations, mean over seeds; reported, not scored):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1106.0 | 78.2 % | 0.0 % | 21.8 % | 0.0 % | 0.0 % | 398.1 | 5.7 % | 1830.7 | magneto.B.s10 |
| magneto_B_early | 1173.0 | 65.6 % | 0.0 % | 34.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 8.0 | magneto.B_early.s12 |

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
| magneto_A | 1 | 6 of 6 | yes | 957222 / 957222 (same digest) | yes |
| magneto_B | 1 | 6 of 6 | yes | 145005 / 145005 (same digest) | yes |
| magneto_B_early | 1 | 6 of 6 | yes | 179830 / 179830 (same digest) | yes |

## Check 4: Lifelike visuals

not run: no docs/qa/round-03.visual.json (critic rubric and blind test not done; no 3D world yet)

## Check 5: Interaction

not built: no ui/ directory

## Check 6: Performance

not built: no 3D client and no perf run output

## Check 7: sourcing

Items passing: 420 of 420 (score 100.0; pass only at 100 %).
- Parameter references in scenarios: 146 of 146 resolve to a sourced or estimated value with a known source.
- Table entries with a value: 273 of 273 name a source id that resolves in docs/sources.md (59 source ids known).
- D-entries classified as source conflicts: D001 (S001, S010: names two or more).
- All tables: 345 entries (sourced 134, gap 72, derived 6, estimate 130, fitted 3); estimate share 47.6 % of valued entries, derived 2.2 %.
- Used by scenarios: 129 entries (sourced 32, estimate 91, derived 3, fitted 3); estimate share 70.5 % of valued, derived 2.3 %.

### Leakage scan: PASS (0 hit(s) in 61 files)

Patterns: target values from scorer/targets.json (1188, 1,188, 13.17, 27.27, 1175, 1,175, 7.35, 24.51, 1335, 1,335, 5.03, 21.57), 36 headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json).

Fitted values (D007 d): `worker.both.pace.factor` = 0.75 (CAL-03, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.variability.spread` = 0.5 (CAL-03, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d); `worker.both.allowance.share` = 0 (CAL-03, sim/params/worker_performance.json): calibrated on slice 1 (allowed, D004 d).

## Diagnostics (information only, not scored)

### Input consistency of paced lines (inputs only, no simulation)

Slot = pitch / speed, the time between units the chain presents. Work content = sum of the nominal operation times (pace 1) of the line's work stations. A ratio above 1 means the inputs cannot be balanced at that speed and pitch: the chain must stop, or work must leave unfinished. "At pace" multiplies by the scenario's worker pace factor (an input; see the header if it is fitted).

| Scenario | Transport | Slot (s) | Men | Work content (s/unit) | Per man (s) | Per man / slot | At pace | Largest station (s) | Largest / slot | At pace |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_B | magneto.B.line | 24.55 | 14 | 380.1 | 27.2 | 1.11 | 0.83 (x0.75) | magneto.B.s11: 34.3 (1 eff. men) | 1.40 | 1.05 |
| magneto_B_early | magneto.B.line | 24.55 | 18 | 386.9 | 21.5 | 0.88 | 0.66 (x0.75) | magneto.B_early.s12: 30.2 (1 eff. men) | 1.23 | 0.92 |

### Incomplete-work policies side by side (check-1 protocol, mean over seeds)

The scenario's own setting is marked. A policy needing structure the scenario does not declare is not available; the scorer does not invent it.

| Scenario | Policy | Units/shift | Labour min/unit | Chain stopped | Line stops | Follow events | Incomplete events | Units repaired |
|---|---|---|---|---|---|---|---|---|
| magneto_B | line_stop | 1091.9 | 6.15 | 7.0 % | 487.1 | 0.0 | 487.1 | 0.0 |
| magneto_B | follow, then line_stop (scenario) | 1106.0 | 6.08 | 5.7 % | 398.1 | 1830.7 | 398.1 | 0.0 |
| magneto_B | pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B | follow, then pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B_early | line_stop | 1172.8 | 7.37 | 0.0 % | 4.9 | 0.0 | 4.9 | 0.0 |
| magneto_B_early | follow, then line_stop (scenario) | 1173.0 | 7.37 | 0.0 % | 0.0 | 8.0 | 0.0 | 0.0 |
| magneto_B_early | pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |
| magneto_B_early | follow, then pass_on | not available: no repair station on magneto.B.line (adding one would add an unsourced worker) | | | | | | |

## Failures in plain words

- Check 4 (Lifelike visuals): not run: no docs/qa/round-03.visual.json (critic rubric and blind test not done; no 3D world yet).
- Check 5 (Interaction): not built: no ui/ directory.
- Check 6 (Performance): not built: no 3D client and no perf run output.

---

## Critic's notes (QA critic, added after the generated content above)

Added by the QA critic (Opus, high effort) on 2026-12-09. The generated content above has not been edited. I built none of the scored work. I did not read `eval_private/` or any holdout file. I ran `npm run score` once at `cc2b629` (exit 0, 47.5 s wall clock). The only commit after CAL-03 (`6c5cff0`) touches `docs/status.md` alone, so the inputs are exactly the CAL-03 inputs. The round-03 means match the CAL-03 table to the unit (1487.10, 1106.00, 1173.00).

### N1. Round 02 against round 03, as measured

CAL-02 and CAL-03 landed on the same point (pace 0.75, spread 0.5, allowance 0). Since round 02 the check-1 code has changed only the bottleneck label (`git diff 9b5ec66 HEAD -- scorer/`). `targets.json` and `leakage_patterns.json` have not changed. So the check-1 differences below come from the D009 input revision alone.

| Target | R02 sim | R03 sim | Change | R02 score | R03 score | Score change |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | 1484.60 | 1487.10 | +0.2 % | 62.6 | 62.1 | **-0.5** |
| magneto.A.labour_min_per_unit | 10.55 | 10.53 | -0.2 % | 75.2 | 74.9 | **-0.3** |
| magneto.A.interval_s | 21.82 | 21.79 | -0.1 % | 75.1 | 74.7 | **-0.4** |
| magneto.B.throughput_per_shift | 882.60 | 1106.00 | +25.3 % | 40.3 | 82.1 | +41.8 |
| magneto.B.labour_min_per_unit | 7.61 | 6.08 | -20.1 % | 0.0 | 73.0 | +73.0 |
| magneto.B.interval_s | 32.63 | 26.04 | -20.2 % | 0.0 | 73.2 | +73.2 |
| magneto.B_early.throughput_per_shift | 984.70 | 1173.00 | +19.1 % | 84.5 | 100.0 | +15.5 |
| magneto.B_early.labour_min_per_unit | 8.77 | 7.37 | -16.0 % | 76.5 | 100.0 | +23.5 |
| magneto.B_early.interval_s | 29.25 | 24.55 | -16.1 % | 76.7 | 100.0 | +23.3 |

| Check | R02 | R03 | Pass R02 -> R03 |
|---|---|---|---|
| 1 Historical fit (average / minimum) | 54.5 / 0.0 | 82.2 / 62.1 | FAIL -> PASS |
| 2 Holdout | judge only | judge only | - |
| 3 Causal plausibility | 85.7 (browser parity 0) | 100.0 (all subtests 100) | FAIL -> PASS |
| 4 Visuals | 0 | 0 | FAIL |
| 5 Interaction | 0 | 0 | FAIL |
| 6 Performance | 0 | 0 | FAIL |
| 7 Sourcing | 100 (415/415) | 100 (420/420) | PASS -> PASS |
| Estimate share, entries used by scenarios | 70.5 % | 70.5 % | unchanged |
| Leakage scan | 0 hits / 38 files | 0 hits / 61 files | PASS -> PASS |
| Overall (builders) | 40.0 | 47.0 | |

**What got worse or did not improve (measured):**
- All three State A scores fell slightly (-0.3 to -0.5). The 2.5-unit change in throughput is about one per-seed SD (2.4 in R03, 5.9 in R02), so I read it as noise. It is reported because it is not a gain.
- State A WIP rose 37.08 -> 45.87 (+24 %) and lead time 13.49 -> 16.66 min (+23 %) at unchanged throughput. The State A working share fell 75.5 % -> 64.4 % and blocked time rose 9.3 % -> 25.2 %. The bottleneck moved st08 -> st20. Not scored, but see N6 item 3: the WIP now exceeds what the rail can physically hold.
- Idle share rose on both 1914 lines: B 17.2 % -> 21.8 %, B_early 27.3 % -> 34.4 %.
- The March 1914 scenario lost all its seed spread (SD 5.06 -> 0.00) because it is now chain-capped (N3). Its three 100s do not measure worker performance.
- Calibration convergence did not improve: CAL-03 hits all three bounds, at exactly the same point as CAL-02 (N4).
- The estimate share of the inputs the scenarios use is unchanged at 70.5 %.

### N2. Did browser parity really run in a browser? Yes, with two limits

Verified in code, not only from the round text. `scorer/lib/browser_parity.ts` uses Vite to bundle `scorer/browser/parity_page.ts` and `sim/worker/worker.ts`. The worker is started with `new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })` in `sim/worker/spawn.ts`. The bundle is served over a local HTTP server. Playwright launches Chrome and calls `runParity` in the page, and the page drives the worker through the typed client (`SimClient`) by message passing. The Node side calls `createSim` directly. Both sides run the same plan (`scorer/lib/parity_plan.ts`).

The comparison checks, field by field: six hash checkpoints, the final KPI JSON, the event count plus a double FNV digest, and a snapshot/restore replay. The user agent in the output (`HeadlessChrome/158.0.0.0`) comes from `navigator.userAgent` inside the page, so it cannot have come from Node. Negative tests of the comparator exist (`scorer/test/diagnostics.test.ts`, lines 94-103).

Limits:
1. One seed (seed 1) and one plan per scenario.
2. Only a Chromium-family browser was used. Chrome and Node both run V8, so this does not test a different JavaScript engine. The risk is low: the only transcendental call in `sim/src` is `Math.sqrt` (`engine/dist.ts`), which IEEE 754 requires to be correctly rounded. But the phone target is Safari, and Playwright's WebKit is installed on this machine (`~/Library/Caches/ms-playwright/webkit-2359`). A WebKit run would be cheap.

### N3. What the unscored input-consistency diagnostics show

- **14-man line (State B):** work per man is 27.2 s against a 24.55 s slot (ratio 1.11 at MTM normal pace). Even after D009, 14 men at normal pace cannot keep up with a 44 in/min chain at an 18-in pitch. At the fitted pace (0.75) the average fits (0.83). But the largest station (s11, 34.3 s, 25.7 s at that pace) still exceeds the slot (1.05), so the chain stops 5.7 % of the time.
- **18-man line (March 1914):** the ratios are 0.88 average and 1.23 largest at normal pace, and 0.66 and 0.92 at the fitted pace. Every station fits inside the slot, so the chain never stops. Output therefore equals the chain cap, 480 x 44 / 18 = **1,173.3 per 8 h**, the same on every seed. The target is 1,175 (0.2 % away). These three 100s come from the **estimated pitch**: an estimated 16-in outer diameter plus an unsourced 2-in dog, set blind at `1a3eb48` before round 02. Review 02 F7 already flagged the coincidence. They test the pitch estimate, not work content and not worker parameters (CAL-03: elasticity to pace 0.04, to spread 0.00).
- **Ceiling for State B:** at an 18-in pitch, State B can never exceed 1,173 per 8 h, whatever the content or pace. The best scores it can reach are about 94.7 / 90.3 / 90.5 (my arithmetic with the check-1 formula).
- **Incomplete-work policies:** pure line-stop gives 1,091.9 against 1,106.0 for the scenario's follow-then-stop policy (-1.3 %) on State B. Pass-on is "not available" because the scenarios declare no repair station. So review 02 M3 is half done: the alternative that S001 also allows ("hurrying the slow men" without stopping the chain) is still untested.

### N4. CAL-03 hit all its bounds: what that means for the chassis line (D003 d, D008)

- **Not converged, for the same reasons as CAL-02.** All three parameters sit on bounds: pace 0.75 (lower), spread 0.5 (upper), allowance 0 (lower). The pace profile is still falling at the bound (17.6 at 0.75, 18.5 at 0.80), so the unconstrained optimum lies below 0.75, which is faster than 1.33 x MTM normal. Nothing outside the targets supports that pace. The plant's own May 1914 motor-line times are slower than MTM normal (historian's review, item 6).
- **Not identified.** CAL-03's own note says the nine targets are three throughputs. At the fitted point the March 1914 scenario is chain-capped and carries no information about the worker parameters. Its only pull is toward pace <= 0.80, because above that it falls below the cap. That leaves two informative data points, and they pull in opposite directions. State A is best near pace 1.0: the CAL-03 grid gives 1,116.7 at pace 1.0, -6 %. State B wants pace below 0.75. Spread works mainly through State A's blocking (elasticity -0.07 in A, -0.03 in B) and acts as a brake on A while pace speeds up B: the same compensation D008 recorded for CAL-02.
- **The check-1 pass depends on the bound values.** The CAL-03 grid at pace 1.0, spread 0.5, allowance 0 (seeds 1-3) gives A 1,116.7, B 831.0 and B_early 957.3. By the check-1 formula (my arithmetic on those means) the scores are A 100 / 100 / 100, B 30.6 / 0 / 0, B_early 78.7 / 68.0 / 68.0. The mean is 60.6, which agrees with the grid's loss of 39.4. At neutral pace check 1 fails, with two KPIs at 0.
- **Consequence:** D008 (a) applies to CAL-03 exactly as it did to CAL-02, so **do not carry CAL-03 to the chassis line**. The reference stays at neutral pace 1.0. D008 left spread and allowance "to be set by the next calibration", but CAL-03 did not set them (both are on bounds), so they are still open. D003 (d) requires every chassis input to be fixed and committed before the first chassis run.
- Carrying pace 0.75 would scale every chassis operation time by 0.75. For the unpaced State A gangs, which D003 calls the informative holdout case, the magneto State A evidence says this over-produces by about a quarter.
- The lead needs a D-entry before slice 2 runs. It should cover:
  - pace 1.0 and why;
  - spread and allowance from an outside source, fixed in advance, or 0 with the reason;
  - a statement that slice 1 passes check 1 only at the bound values, so the judge reads the check-1 vs check-2 gap with that in mind.

### N5. Adversarial audit of D009

Ratings:
- **Sound:** I would have made the same call blind on the cited evidence.
- **Defensible:** a careful blind analyst could have gone either way; the evidence supports the call at least weakly.
- **Motivated:** on the cited evidence alone I would not have made the call blind; the timing and direction suggest the miss decided it.

Content effects are the historian's figures (sums over the 14-man stations, applied cumulatively; State A 604.8 -> 510.8 s; State B 503.9 -> 380.0 s).

| D009 item | State B content | Evidence as cited | Same call blind? | Rating |
|---|---|---|---|---|
| (a) Lock-wiring dropped, both states | -42.3 s | The original op was marked "Inf. only", resting on a drilled head (S134). Ford parts lists (S151) carry clamp-screw wire in 1909 and Sept 1912 and none from Jan 1913 to Feb 1915; two 1914-15 repair texts (S152, S131) remove the magnets with no wire. Weakness: the lists also dropped the wire for 1909-10 service parts, which could mean a catalogue change (wire moved to bulk stock) rather than a design change, and the listed wire was for the clamp screws, not the bolts the op modelled | Yes. An inference-only op that two dated document types fail to support should go | **Sound** |
| (b) Clamp gauge dropped, both states (inspection kept) | -20.4 s | The only source (S130, 1925) places the gauge after transmission assembly. S001 p.124 has "gauge coil" on the motor line, and p.133 has "Magnets striking spool" at the motor test. Keeping op 28 (silence) while dropping op 27 (positive evidence of a location elsewhere) is principled | Probably, but blind I would more likely have marked it `gap` or optional than delete it | **Defensible** |
| (c1) MTM unit values M4C, M6C corrected | +1.3 s | Printed card S149, cross-checked with S150. The historian also overruled the reviewer's claimed unload error (a text slip only) | Yes | **Sound** |
| (c2) Simultaneous two-hand motions (Table X "easy" pairs only), both states | -35.8 s | Standard MTM-1 rule for a trained operator. The 1913-14 hand method is undocumented; one 1913 photo shows two-handed work. align_check almost halves (227.4 -> 121.0 TMU) on a "two magnets at once" method assumption | A competent blind MTM analyst would chart two-handed work, so the one-handed blind method was the error. But it is the second-largest cut and rests on an undocumented method | **Defensible** |
| (d) Both sides worked in 1914, far-half re-presentation still charged | -26.8 s (State B only) | Two dark 1914 halftones (S001 pp.109-110) against two one-sided 1913 views; no text. The near-side men could be stock men or a foreman. The blind Phase 0 delivery (`1a3eb48`, before round 02) already read the same photos as "probably both sides worked" and **chose not to** carry it into the times. No new source has arrived since, only brighter crops. Choosing each man's side to minimise re-presentations also lowers content. In mitigation: the re-presentation charge is kept, the call was written up with evidence first, and the B_early output does not depend on it (chain cap) | No. The blind analyst, with the same evidence, made the opposite call. I would have kept one side as the base case and both sides as a declared sensitivity | **Motivated (mild)** |
| (e) State A kept at 29 operations by splitting the three longest | +3.0 s vs 26 ops; **no output effect** | S001 "splitting the one-man operations into 29 operations"; the rule was written before computing. I checked its influence (scratch script, minimum-largest contiguous partition into exactly 29 operations): with only the run-downs splittable in halves the smallest possible largest operation is 27.6 s; with every four-position op splittable it is 26.1 s. The D009 rule gives 26.6 s, so no 29-operation rule would change State A materially | Yes, as a modelling device | **Sound** |

**"Every adopted change lowered work content."** This is almost true, but not quite. The MTM unit correction raised content (+1.3 s). The historian also declined three content-lowering suggestions from review 02: the separate brass-screw tightening pass was kept, inspection op 28 was kept, and the unload error was shown to be a text slip. The historian also used S001's own motor-line times to argue *against* shortening fastening elements. That pattern argues against a general motive. Item (d) is the exception.

**State A direction.** At identical worker parameters State A did not move: 1,484.6 -> 1,487.1 per 9 h. The "about a quarter" over-production was already there in round 02 (+25.0 %, now +25.2 %), so D009 did not make State A's fit worse.
- Why: State A's rate is set by its longest operation, the four-bolt brace run-down (26.6 s; five whole copies, op10 and op17-op20), which D009 did not touch. D009 cut 94 s (15.5 %) from State A content with no output effect.
- On its own evidence-neutral terms, what got worse is State A's *internal picture*. Twenty-nine men averaging 17.6 s of content behind a 26.6 s operation is a 34 % balance loss (22 % before), which shows up as 25.2 % blocked time. No source says whether a line Ford had just set up by "splitting the one-man operations into 29 operations" ran with a third of its paid time lost to balance.

What this implies:
1. The State A target tests one element, the brace run-down, not the content table. Content fell 15 % with no output change. The often-cited "State A fits at about normal pace" (D007 e, D008 a) is evidence about that one element.
2. The over-production at the fitted point comes from the shared pace being pulled to its bound by State B and the chain-capped March point, not from D009.
3. The changes D009 applied "to both states alike" are symmetric in content but not in effect. In State A they fall on operations that are not the bottleneck; in State B they fall on pooled station content. So D009 narrowed the A/B gap through changes labelled state-neutral. That follows from the model structure and is not evidence of motive, but it belongs in the record.
4. The run-down tool (brace at 6.13 s per bolt in 1913, geared driver at 2.57 s in 1914) is the largest state-specific content difference. It rests on one low-resolution 1914 photo (review 02 F8). It now carries State A's fit by itself and a large part of the A/B difference, which makes it the most valuable input to verify.

**Output figures in the revised text.** I scanned all 513 lines added to `sim/params` and `sim/scenarios` between `4eda8d7` and `6c5cff0` for:
- every target value, with and without thousands separators;
- the chain cap (1,173);
- "per hour / day / shift", "assemblies", "in excess", "output", "produced", "record" and "man's time".

**None of the D009 text carries an output figure.** The hits were page and leaf numbers, a pixel count (1,154 px) and the phrase "no output figure of this line was used". Two pre-existing leaks turned up elsewhere (N6 item 1).

### N6. Other findings

1. **Guardrail 1, minor, two pre-existing items the scorer cannot see.**
   - `sim/params/magneto_B.json`, `magneto.B.crew.total`: the quote was trimmed after review 02, but the *notes* still quote the output phrase "'160 in excess'".
   - `sim/params/magneto_A.json`, `magneto.A.prior_bench.hours_per_day`: the quote is "turning out from 35 to 40 completed assemblies per 9-hour day." This is a bench output figure, present since Phase 0 (`9ff7633`). It contradicts the neighbouring note, which says bench output figures are kept out of this file.

   Neither is a scored target. Both are output information in config. Neither phrase is in `scorer/leakage_patterns.json`: review 02 asked for "160 in excess" to be added and it was not.
2. **Bottleneck detector on a chain-capped line.** For B_early the detector names station s12, while the chain sets the rate (SD 0, elasticity to pace about 0). Speeding up s12 cannot raise output. Check 3's bottleneck test passes at 100 because it only checks that the label moves when a station's utilisation passes the old one's; it never checks that relieving the named bottleneck raises throughput. The UI heatmap will mislead on paced lines. This is a missing strength in the test, not a weakening.
3. **State A holds more flywheels than its rail can carry.** WIP counts units from line entry to completion (head stock excluded). It averages 45.9, but 29 positions x 22 in = 638 in of working rail holds about 40 touching 16-in flywheels. The cause is `magneto.A.station.buffer_capacity` = 1, which rounds up a derived "about a third of a flywheel" (its own note). KPI direction, stated only so it is on record and **not** as a reason to change anything: less buffering would mean more blocking and lower State A throughput at a given pace. Any change must come from geometry and be logged.
4. **Check 5 blocker in the sim.** `addSegment` and `removeSegment` throw "not implemented" (`sim/src/model/sim.ts`). The checklist's "add and remove a conveyor segment" capability cannot pass until the sim implements them.
5. **Guardrail 2.** Every new parameter id (`side_14`, `side_18`, `op07a`-`op09b`) resolves, and S149-S152 are in `docs/sources.md`. No unsourced input found. The estimate share of the inputs the scenarios use stays at 70.5 %.

### N7. Slice-1 gate verdict for checks 1, 3 and 7

**By the checklist thresholds, checks 1, 3 and 7 pass in round 03.**
- Check 1: average 82.2 >= 70, minimum 62.1 >= 40.
- Check 3: every subtest is 100 in every scenario.
- Check 7: 420 of 420 resolve.

The gate record must carry these caveats:
- The fitted values are not converged, and at neutral pace check 1 fails (about 60.6, two KPIs at 0; N4).
- Three of the nine KPIs are 100 because an estimated pitch caps the March 1914 line at the target (N3).
- State B cannot exceed about 92 on average at the current pitch.

The checklist does not require convergence, so this is a pass. I would not call the slice-1 simulation "calibrated". I recommend the lead record the pass with these caveats in a D-entry, not only in `status.md`.

**What remains for the slice-1 gate overall:**
- **Check 4 (0):**
  - Matched cameras exist for only R001 and R004 (`world/cameras/`).
  - There is no client to render from, no "1914 photo" mode and no `round-NN.visual.json`.
  - The 10-waypoint 4K tour has not been run.
  - Thresholds: rubric >= 3.5 and fool rate >= 10 %.
  - The magneto line has about five period photos (R001, S001 p.19, p.109 and two on p.110), so the lead must decide how the "at least 20 reference photos" rule applies to a slice-1 gate.
- **Check 5 (0):** there is no `ui/` and no Playwright suite. All capabilities must pass, and the segment commands are blocked in the sim (N6 item 4).
- **Check 6 (0):** there is no client and no perf run. Thresholds: desktop 60 fps median and 45 fps 1 % low on the tour, the phone loads, first view <= 8 s.
- Check 2 belongs to the slice-2 gate (judge only).

### N8. Recommendation: (i) accept the magneto fit as it stands and move on, recording the miss, on four conditions

Reasons:
1. **The slice has given what a calibration slice can give.** One shared pace cannot fit both 1913 and 1914: State A sits near 1.0, while State B is below 0.75 and capped. More input work on this line can only move State B. Every further change now carries D009's hindsight risk, because every agent knows the size and direction of the miss.
2. **Against (ii), further input research now:** at an 18-in pitch, 1,335 per 8 h is unreachable at any content or pace. The input with the most leverage on State B and B_early is the pitch, which is also the one input that already coincides with a target. Revising it after this round is the move with the highest leakage risk. The open items (pitch and carrier, sides, run-down tools, flywheel OD) need the July 1914 Engineering Magazine halftones (S106, HathiTrust seq 581-583), which are already being fetched by hand. Process them when they arrive, under a measurement protocol committed *before* the images are opened (what is measured, how, and the rule that maps a measurement to a value), and accept whatever result follows. That is standing work, not a reason to hold the slice.
3. **Against (iii), a model change:** the only changes that would close State B are a state-specific pace, a learning curve, or chain pacing as a performance effect. None has an outside magnitude (D008 d, review 02 M1). Fitting any of them on State B would be back-solving with one data point per state.

Conditions:
- (a) A D-entry records the State B miss, the non-convergence, the March 1914 cap coincidence and the State B ceiling.
- (b) CAL-03 is not carried forward. The chassis worker parameters are fixed per N4 and committed with a git hash before the first chassis run.
- (c) Both sides (D009 d) becomes a declared sensitivity: each round reports State B with one side (407.8 s) next to both sides until the halftones decide.
- (d) An independent check of the 1913 run-down tool, which alone carries State A's fit.

All four conditions respect guardrail 1: no input moves because of a KPI.

### N9. Highest-value fixes per builder role (ranked)

**Historian**
1. Before the July 1914 halftones arrive, write and commit the measurement protocol: pitch and carrier, sides and the role of the near-side men, run-down tools. Measure only after the commit. Do not open score files.
2. Find evidence for the 1913 run-down tool: brace or geared driver (Colvin 1913, S140-S148; NARA R001 at full resolution). This one element sets State A's rate.
3. Find the flywheel OD (the pitch depends on it): the full Ford Service 1925 PDF (S130), Dyke's, or the T-701 drawing at the Benson Ford Research Center.
4. Trim the output text from `magneto.B.crew.total` (notes) and `magneto.A.prior_bench.hours_per_day` (quote).

**Sim engineer**
1. Add "160 in excess" and "35 to 40" (bench output) to `scorer/leakage_patterns.json`.
2. Implement `addSegment` and `removeSegment` (check 5 blocker).
3. Add a causal arm to the bottleneck subtest: relieving the named bottleneck by 10-20 % must raise throughput, otherwise the transport is the bottleneck. Fix the detector for chain-capped lines.
4. Re-derive the State A inter-station capacity from geometry (N6 item 3). Log it with the KPI direction stated only afterwards, and never pick a value with the fit in view.
5. Information-only rows in the round file: check 1 at neutral pace 1.0, and State B one side vs both sides.
6. A WebKit run in browser parity.
7. Identification diagnostics in the calibration, flagging scenarios that sit on a transport cap as uninformative.

**Frontend:** `ui/` and the Playwright suite (check 5); the segment commands need the sim first. Not reviewed this round.

**Environment, machinery, crowd, lighting:** not reviewed this round (no client; check 4 not run). The highest-value item for the gate is a matched camera set and a render path from it. Only R001 and R004 have cameras.

### N10. What I did not finish or could not verify

- No visual round: there is no client and no `round-03.visual.json`, and no renders went into `renders/round-03/`.
- The neutral-pace figures come from CAL-03's 3-seed grid, not from a 10-seed run. I ran no extra sim probes.
- I did not reverse the D009 items one at a time, so I cannot say which of them the check-1 pass depends on. With none of them applied (round 02), check 1 failed at 54.5.
- I did not read the S149, S151 or S152 page images myself. The ratings rest on the evidence as the historian cited it.
- Browser parity was checked on Chrome only; I did not run WebKit or Firefox.
