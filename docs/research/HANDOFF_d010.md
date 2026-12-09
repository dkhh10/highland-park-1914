# Handoff: D010 parameter task (historian, 2026-12-09, interrupted)

Status: interrupted by machine suspension. `sim/params/` was reverted to HEAD, so nothing is half-edited.
The edits were finished and deterministic, so they can be regenerated in one command from the scripts
in `docs/research/d010_scripts/`. Nothing committed.

## Done (measured, then reverted)
- `regroup.py` reproduces the committed D009 both-sides station values from the MTM composites
  (13 of 14 exact; st06 gives 23.1 against the committed 23.0, a rounding difference) and gives
  **407.8 s** one-sided for the 14-station grouping, which matches review item 9.
- D007 (a) rule under one-sided content:
  - **14 stations:** the committed grouping attains the minimum largest station (36.3 s, st11;
    37 groupings tie), so it is kept. One-sided values st01-st14: 29.4, 24.1, 24.1, 24.1, 33.4,
    25.0, 19.3, 19.3, 36.2, 36.2, 36.3, 30.7, 34.1, 35.6. Sum 407.8 (range 322-563).
  - **18 stations:** the committed grouping does not attain the minimum (33.4 s against 31.7 s),
    so the stations are regrouped: 01+02 | 03 | 04 | 05 | 06+07 | 08+09 | 10+11 | 12 | 13 | 14 |
    15 | 16+17 | 18+19 | 20+21 | 22 | 23 | 24 | 28+29. Values: 29.4, 24.1, 24.1, 24.1, 22.1,
    25.0, 31.7, 19.3, 18.8, 18.8, 18.8, 31.2, 25.0, 30.7, 18.3, 18.3, 18.3, 18.7. Sum 416.7
    (range 329-575).
  - Tie rule: keep the committed grouping if it attains the minimum; otherwise take the
    lexicographic minimax. Two 18-station minimisers exist; the other one ends op24+op28 | op29.
- **Conflict with the brief:** `sim/params/magneto_B_bothsides.json` with the same ids would break
  check 7 (b). `listParamTables` reads every `*.json` in `sim/params/` and `indexTables` reports
  duplicate ids. `apply.py` therefore writes it to `sim/params/sensitivity/magneto_B_bothsides.json`,
  which a scenario loads as `"sensitivity/magneto_B_bothsides.json"` instead of `magneto_B.json`.
  The chief architect has to accept this or choose another path.
- Leak fixes (done in `apply.py` and inline before the revert):
  - `magneto.B.crew.total` notes: the "160 in excess" phrase is replaced by a neutral sentence.
  - `magneto.A.prior_bench.hours_per_day` quote is now "each workman on this job doing all the
    assembling of one fly-wheel magneto and turning out [...] per 9-hour day." This was checked on
    the page image, leaf 135.
  - The magneto_A edit is NOT in `apply.py`. Redo it by hand.

## Next steps
1. `python3 docs/research/d010_scripts/apply.py`. Fix the hard-coded `sys.path` line first, so it
   points at `docs/research/d010_scripts`. Then redo the magneto_A quote edit above.
2. Write item 12 in `docs/research/magneto_inputs_review.md` with the two tables above. The notes
   written by `apply.py` cite "item 12", so it must exist.
3. Parse-check all JSON. Run `python3 docs/research/d010_scripts/leakgrep.py` and finish triaging
   the hits. Partial triage, first 70 hits: "worked 9 hours per day for 26 days" in the chassis_A
   quotes is an input (hours and days), not an output. No other numeric output figure was seen yet.
   Still unread: the rest of magneto_A, magneto_B and worker_performance.
4. Phrases for `scorer/leakage_patterns.json` (sim engineer): "160 in excess", "35 to 40".
5. Tell the environment builder: `world/layout/magneto_B_early.json` derives from `grouping_18` and
   `side_18`, which change.
6. Not started:
   - Task 3: `docs/research/protocol_em_july1914_photos.md`.
   - Task 4: `docs/research/worker_variability_sources.md`.
