# Handoff: scorer and sim work block (branch worktree-agent-a78bdadc6ef24a080)

Suspended at the coordinator's checkpoint. No push. Base: main 69f3afd (fast-forwarded).

## Done (committed)
- c7e286d Sim: an explicit addSegment id `<transport>.seg<n>` advances the generator, so
  replaying `command.applied` args reproduces stateHash and layout (2 new tests in segments.test.ts).
- 1d9546f Flaky magneto run tests: 20 runs "alone" (machine loaded by other agents, load 8 to 123)
  and 5 under an extra 16-thread burner: every failure was a 5 s TestTimeoutError (magneto_A
  2.6 to 17.6 s), never an assertion. Explicit 60 s timeout; all 5 loaded runs then passed.
- 416de2c Checks 4, 5, 6 computed by the scorer (check4_visual.ts, check5_interaction.ts,
  check6_perf.ts, lib/ui_runs.ts, lib/render_checks456.ts, visual/blind_pairs.ts =
  `npm run blind:pairs`; check_ui/check_perf take --run-id/--commit; check_perf writes raw frame
  times; old round-NN.perf.json path removed; `--skip-ui` for scratch runs).
- e11955c Causal arm in the bottleneck subtest, neutral-pace info row, WebKit parity (cached
  webkit-2359 via executablePath; never downloads), glb unknown-extension leakage hit, nextRound
  counts only round reports.
- 8a07d05 docs/interfaces/scorer.md v0.3 (all readings and formulas), sim_api.md replay note.
- Verified: typecheck exit 0; vitest on changed/new files 60/60 pass; `npm run parity`:
  magneto_A/B/B_early 100 in Chrome 158 and WebKit 27.2.

## Half-done / not verified
- Full `npm test` after the last edits not re-run (the earlier full run had 1 timeout in
  check3 test, fixed with an explicit 60 s timeout, re-run of that file passed).
- Scratch `npm run score` was killed at the checkpoint during check 5 (check_ui running, load
  ~120-180): NO measured scores for checks 4-6 yet. Check 6 will very likely score 0
  "untrustworthy" until the machine is idle.
- blind_pairs.ts has not been run against real renders.

## Next steps
1. `ln -s "/Users/dk/Projects/First Ford Factory 3D/node_modules" node_modules` if missing (do not commit it).
2. `npx vitest run` (full) and `npm run typecheck`; fix any timeout honestly.
3. On an idle machine: `HP_PERF_IDLE_WAIT_S=600 npm run score` (scratch); read scorer/out/score.md.
4. Try `npm run blind:pairs -- --round 99 --renders renders/round-04` in a scratch copy only
   (it writes docs/qa/round-99.blindkey.json: delete afterwards; round-04 sidecars lack
   cameraPoseVerified, so expect "0 verified renders" skips).
5. Report to the lead: open readings for the chief architect (check 6 pass impossible without a
   phone, as written; check 4 pass withheld below 20 photos; tour rubric gated separately).
6. Historian parameters for troughs/racks (not implemented, values not invented): per line and
   state, per small part (magnet board, bolt, screw, washer, support, clamp): quantity per unit
   and consuming operation, trough compartments per station, initial fill, replenishment
   interval and batch (or reorder rule and who refills); finished-goods rack capacity, initial
   stock, removal interval and batch (State B: demand rule of the chain elevator/chutes), and
   whether the last man blocks when the rack is full. Only bin_capacity_sets (200, estimate) exists.
7. ui/ change requests: count long frames over the whole script incl. loads (no 500 ms
   exclusion) and report the max frame over all frames; render CLI waypoint mode (10 tour poses
   with hfov, 4K, verified pose in the sidecar) for check 4c.
