# Handoff: slice 1 frontend (branch worktree-agent-a238673727222c71b)

## Done (committed)
- Vite + TS app in `ui/` (Preact + signals store/actions per ui_state.md, `window.__hp` hooks, URL state),
  sim driven in the Web Worker via `SimClient` (`ui/src/simdriver.ts`: 5-min snapshots, 2-h scrub range,
  recorded what-if commands replayed at their times), inspector with citations resolved from
  `docs/sources.md` (build-time virtual module `ui/build/sources_plugin.ts`), KPI panel with D001 tooltips,
  utilisation bars, bottleneck, heatmap.
- `world/src/`: WebGPURenderer (WebGL2 fallback, `?renderer=webgl2`), tiers, proxy scene bound to `view()`
  with §7 thinning, walk/fly/tour rig with collision, picking, labels. Local stand-ins in
  `world/src/binding/` (frame_local, geometry/layout reader, assets_local, photo_local): merge notes in `ui/README.md`.
- `npm run check:ui` (`scorer/ui/check_ui.ts`), `npm run check:perf` (`scorer/ui/check_perf.ts`), `ui/test/driver.test.ts`.
- `npm test` 167/167 + new tests pass; `npm run typecheck` passes; leakage scan: 0 hits in ui/ and world/.

## Last measured
- check:ui (headless Chrome 158, WebGPU): 11/13. C4f fails honestly (sim: addSegment/removeSegment
  "not implemented in sim v0.1"). C5 fails on the new stronger check "scrub forward to the end restores the
  identical end state" (hash differs); scrub-back-twice and reset-vs-fresh-load are identical.
  0 console errors, 0 frames > 100 ms.
- check:perf at 2560x1440 (M2, headless and headed): median 59.9 fps, 1% low 53.5-54.3 fps all tiers and
  both backends, ~80 draw calls, ~44k tris (proxies); CPU ~1 ms/frame; load ready 118 ms local, 197 ms at
  50 Mbit/s; bundle 1.3 MB. Soak 90 s at 1000x (25.5 sim h): main heap 40 -> 130 MB (snapshots grow, sim_api §10.1).

## Half-done / next steps
1. Debug the C5 replay mismatch. Node shows the sim is step-partition independent and restore is exact
   (tested, temp test deleted). Suspect the driver: reproduce with SimDriver + loopback mixing `tick()` at
   1000x, `apply` at a 5-min boundary, `rewindWithout(0)`, then scrubTo(N-17min) and scrubTo(N); compare
   hashes (test sketch was in part_tmp.test.ts, removed). Check `rewindWithout` snapshot pruning
   (`snaps.filter(t <= s.t)` then later boundaries retaken) and `pruneSnaps` vs `furthest`.
2. Commit the uncommitted bits (this WIP commit) cleanly; re-run `npm run check:ui`.
3. Report to the lead: change requests (sim: addSegment/removeSegment; per-station units done and cycle
   times in KpiReport; snapshot growth; shift start parameter for the clock; command.applied carrying args);
   check 5 integration: scorer runs `npm run check:ui -- --skip-build? --json <file>` and reads
   `{passed,total,allPass,capabilities,excellent}`; exit code 1 unless all pass.
4. Not done: matched camera mode (no world/cameras yet), touch sticks untested, no real assets loaded.
