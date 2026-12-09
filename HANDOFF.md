# Handoff: scorer v0.4 and sim stocks work block (suspended)

Branch: worktree-agent-a5495c10a1670d26e, fast-forwarded to main 6e98b3d, plus one WIP commit.
`npm ci` was run in this worktree. Nothing runs in the background.

## Done (in the WIP commit, typecheck of tsconfig.json passed before the blind-pairs edit; NOT yet tested)
1. Check 4 tour validation (`scorer/checks/check4_visual.ts`): `verifyTourSidecar` accepts the pose
   object render.ts writes and checks pose + final cameraPose against `world/cameras/tour.json`.
2. Check 4c provenance/spread: `tourReview` (approvedBy must name chief architect / QA critic, else
   4c "not run" and tour excluded from all figures; duplicate poses within 1 m and 10 deg -> "invalid";
   waypoint bbox, slice box from world/layout/magneto_*.json "building", coverage share reported).
3. Blind pairs: PAIRS_SCHEMA now hp-blind-pairs/2, KEY_SCHEMA hp-blind-key/2; /1 sets marked invalid
   (no fool rate, gates not met); key must record photoCrop. New `scorer/visual/pair_plan.ts`
   (planPair: plate crop required, refuses cameras without photoCrop, e.g. R001; output height
   <= 1/2 of the smaller source height; same box-halving resampler both sides).
   `scorer/visual/blind_pairs.ts` rewritten to use it (untested in Chrome).
4. Check 7: failing leakage scan -> score 0, pass false, reason; details.itemScore kept;
   overall row in summary says so (`scorer/lib/round.ts`).
5. Causal arm: gain must exceed max(seed SD base, seed SD relieved) (`check3_causal.ts`, `sampleSd`);
   round table shows gain and threshold.
   Render sidecars record commit/treeClean/modifiedTracked (`scorer/ui/render.ts`, `renderBuildInfo`).
   `--round` refuses modified tracked files (`assertRoundTree` in round.ts, called in run.ts).
   Header uses SCORER_VERSION "v0.4". Check 5: C4d/C4e "ledger rows only" flag in summary,
   excellent withheld while set (`ledgerRowsOnly`).
6. Check 6: `hitchAnalysis` (frames > 25 ms: count, durations, period in frames/ms, catch-up
   frames) per run in details and as a table in renderCheck6.
Fixtures copied: `scorer/test/fixtures/round05_tour*.json` (real W01/W06 sidecars, tour.json).

## Half-done / next steps
- Run `npx tsc -p tsconfig.json --noEmit` (blind_pairs/pair_plan edits not yet typechecked).
- Write tests (new file scorer/test/scorer_v04.test.ts): real W01 sidecar fixture passes
  verifyTourSidecar against the fixture tour.json; string pose refused; tourReview not_run / invalid
  (W01=W06 duplicate); /1 pair set invalid; planPair refuses no crop, rects inside crop, downscale>=2;
  check7 with a stale allowlist entry (temp leakage_patterns copy + allow file) -> score 0;
  assertRoundTree/modifiedTrackedFrom; ledger flag; hitchAnalysis on synthetic frames; sampleSd.
- Fix existing tests broken on purpose: checks456.test.ts (excellent now needs kpiRowsChanged with a
  non-ledger row for C4d/C4e; blindSet helper must write photoCrop in the key, schemas are /2).
- Re-evaluate docs/qa/round-05.visual.json in a scratch run (`npm run score -- --skip-ui`), report
  check-4 figures (expected: tour 4c not run, blind invalid, photo 1.77, score about 9.6). Do not
  rewrite round 05.
- Optional smoke run of blind_pairs in Chrome with a scratch round number, then delete its outputs.
- Item 7 (sim stocks) NOT started. Plan: add "magneto_stocks.json" to the three magneto scenarios'
  paramTables; trough compartments as parts buffers counting sets (consume one set per unit at the
  stations per magneto.both.stock.compartments.rule and the grouping params; trays at op02 station);
  new supply kind "reorder" (reorder point, lot, lead time; deliver whole lots that fit); finished
  rack buffer at line exit with periodic removal (cycle, batch); hand_slide last station blocks
  when full, paced chain stops at exit (reason "rack") until a place frees; setBufferCapacity on a
  parts buffer clips level (excess counted as returned); setSupply extended for reorder fields;
  per-buffer level logs for KPI `stocks` (level, mean/min/max, arrived/consumed, waiting); view()
  buffer fields for trough fill and rack stock; units table needs "flywheel sets per compartment";
  state hash/snapshot automatically cover new state; tests for conservation; extend check-3
  monotonicity_supply with starve-by-capacity, slow-delivery and slow-removal predictions.
  Then compare base-case KPIs with and without stocks over seeds 1-10 and REPORT.
- Update docs/interfaces/scorer.md with a "Changes in v0.4" section (flag to chief architect).
- Run npm test, typecheck, npm run parity; commit in logical commits.
